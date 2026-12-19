// Called only after Supabase Auth has validated this exact bearer via getUser.
// A missing assurance claim on an enrolled account must never grant elevation.
export function needsSecondFactor(factors: readonly {factor_type:string;status:string}[] | undefined, verifiedToken: string) {
  if (!factors?.some(f => f.factor_type === 'totp' && f.status === 'verified')) return false;
  try {
    const payload = verifiedToken.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(atob(payload)).aal !== 'aal2';
  } catch { return true; }
}
