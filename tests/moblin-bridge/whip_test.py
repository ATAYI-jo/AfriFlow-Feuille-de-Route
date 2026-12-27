"""Loopback-only test with a synthetic video track. No production service or screen capture."""
import asyncio
import json
import os
import uuid
from urllib.parse import quote, unquote, urljoin, urlsplit, urlunsplit

import aiohttp
from aiortc import RTCConfiguration, RTCPeerConnection, RTCSessionDescription, RTCRtpSender, VideoStreamTrack
from livekit import api, rtc

HOST = "http://127.0.0.1:7880"
WS = "ws://127.0.0.1:7880"
ROOM = "afri-moblin-fixture-" + uuid.uuid4().hex[:12]
KEY = "afri-test"
SECRET = os.environ["AFRI_FIXTURE_SECRET"]
SENDER = "iphone-screen-fixture"

def moblin_link(endpoint):
    parts = urlsplit(endpoint)
    assert parts.scheme in {"http", "https"} and parts.hostname == "127.0.0.1", "fixture only"
    moblin = urlunsplit(({"http": "whip", "https": "whips"}[parts.scheme], parts.netloc, parts.path, parts.query, ""))
    config = {"streams": [{"name": "AfriMeet · essai iPhone", "url": moblin, "selected": True,
                            "backgroundStreaming": True, "backgroundStreamingPiP": True,
                            "video": {"codec": "H.264/AVC", "fps": 30}}]}
    link = "moblin://?" + quote(json.dumps(config, ensure_ascii=False), safe="")
    unpacked = json.loads(unquote(link.split("?", 1)[1]))
    assert unpacked == config
    p = urlsplit(unpacked["streams"][0]["url"])
    decoded = urlunsplit(({"whip": "http", "whips": "https"}[p.scheme], p.netloc, p.path, p.query, ""))
    assert decoded == endpoint
    return decoded

async def main():
    room = rtc.Room()
    pc = RTCPeerConnection(RTCConfiguration(iceServers=[]))
    frame_event = asyncio.Event()
    frame_count = 0
    received_size = None
    received_source = None
    video_tasks = set()
    resource = None
    ingress = None
    track = VideoStreamTrack()

    async def consume(remote_track, publication):
        nonlocal frame_count, received_size, received_source
        stream = rtc.VideoStream(remote_track)
        try:
            async for event in stream:
                frame_count += 1
                received_size = (event.frame.width, event.frame.height)
                received_source = int(publication.source)
                if frame_count >= 10:
                    frame_event.set()
                    break
        finally:
            await stream.aclose()

    @room.on("track_subscribed")
    def subscribed(remote_track, publication, participant):
        if participant.identity == SENDER and remote_track.kind == rtc.TrackKind.KIND_VIDEO:
            t = asyncio.create_task(consume(remote_track, publication))
            video_tasks.add(t)
            t.add_done_callback(video_tasks.discard)

    async with api.LiveKitAPI(HOST, KEY, SECRET) as client, aiohttp.ClientSession() as http:
        try:
            ingress = await client.ingress.create_ingress(api.CreateIngressRequest(
                name="Synthetic iPhone screen fixture",
                input_type=api.IngressInput.WHIP_INPUT,
                room_name=ROOM,
                participant_identity=SENDER,
                participant_name="Test iPhone",
                enable_transcoding=False,
                video=api.IngressVideoOptions(source=api.TrackSource.SCREEN_SHARE, name="Synthetic display"),
            ))
            assert ingress.room_name == ROOM and ingress.stream_key
            endpoint = ingress.url.rstrip("/")
            if not endpoint.endswith("/" + ingress.stream_key):
                endpoint += "/" + ingress.stream_key
            endpoint = moblin_link(endpoint)
            print("PASS: isolated ingress and Moblin URL round-trip; no production credential")
            token = (api.AccessToken(KEY, SECRET).with_identity("observer")
                     .with_grants(api.VideoGrants(room_join=True, room=ROOM, can_publish=False,
                                                 can_subscribe=True, can_publish_data=False)).to_jwt())
            await room.connect(WS, token)
            transceiver = pc.addTransceiver(track, direction="sendonly")
            h264 = [c for c in RTCRtpSender.getCapabilities("video").codecs if c.mimeType.lower() == "video/h264"]
            assert h264, "H264 encoder not available"
            transceiver.setCodecPreferences(h264)
            await pc.setLocalDescription(await pc.createOffer())
            offer = pc.localDescription.sdp
            invalid_endpoint = endpoint.rsplit("/", 1)[0] + "/invalid-" + uuid.uuid4().hex
            async with http.post(invalid_endpoint, data=offer, headers={"Content-Type": "application/sdp"}) as bad:
                assert 400 <= bad.status < 500, f"invalid key got status {bad.status}"
                print(f"PASS: invalid stream key rejected (HTTP {bad.status})")
            async with http.post(endpoint, data=offer, headers={"Content-Type": "application/sdp"}) as response:
                assert response.status in {200, 201}, f"WHIP response: {response.status}"
                answer = await response.text()
                location = response.headers.get("Location")
                resource = urljoin(endpoint, location) if location else None
                if resource:
                    assert urlsplit(resource).hostname == "127.0.0.1"
            await pc.setRemoteDescription(RTCSessionDescription(sdp=answer, type="answer"))
            await asyncio.wait_for(frame_event.wait(), timeout=45)
            assert received_size and received_size[0] > 0 and received_size[1] > 0
            print(f"PASS: observer received {frame_count} H264 video frames at {received_size}, track source={received_source}")
            if received_source == int(rtc.TrackSource.SOURCE_SCREENSHARE):
                print("PASS: stream labeled as screen share")
            else:
                print("NOTE: ingress track is not labeled screen share; UI mapper needed")
        finally:
            if resource:
                async with http.delete(resource) as response:
                    print(f"WHIP transport closed: HTTP {response.status}")
            await pc.close()
            track.stop()
            if ingress:
                await client.ingress.delete_ingress(api.DeleteIngressRequest(ingress_id=ingress.ingress_id))
                listing = await client.ingress.list_ingress(api.ListIngressRequest(room_name=ROOM))
                assert not listing.items
                print("PASS: ingress deleted; the temporary stream key is no longer listed")
            for t in video_tasks.copy():
                t.cancel()
            await room.disconnect()
    print("PASS: synthetic WHIP -> LiveKit -> observer. Actual Moblin/iPhone remains untested.")

asyncio.run(main())
