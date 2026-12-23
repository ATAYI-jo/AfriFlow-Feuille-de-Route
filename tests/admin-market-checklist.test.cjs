const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/../afriflow-admin-market.js','utf8');
const css=fs.readFileSync(__dirname+'/../afriflow-admin-market.css','utf8');
const points={
 'barre basse 5 entrees':['Accueil','Catégories','Panier','Favoris','Compte'].every(x=>js.includes(x)),
 'barre basse pilule':css.includes('.afm-bottom')&&css.includes('border-radius:999px'),
 'icones barre basse':js.includes('afm-bottom-active')&&js.includes('<svg'),
 'motifs pagne frise':css.includes('.afm-frise')&&css.includes('data:image/svg'),
 'motifs hero':css.includes('.afm-hero:before'),
 'animations bandeau':css.includes('@keyframes afm-marquee'),
 'animations cascade':css.includes('@keyframes afm-in2'),
 'badges pulsants':css.includes('@keyframes afm-pulse2'),
 'cadeau remuant':css.includes('@keyframes afm-wiggle2')&&js.includes('afm-gift'),
 // L’ancien hero a été remplacé par le marché en sélection illustré.
 'sélection illustrée':js.includes('id="afm-mix-heading"') && js.includes('Le marché en sélection') && /class="afm-mix-offer"><img src="data:image\/webp;base64,/.test(js) && (js.match(/class="afm-mix-discovery"[^>]*><img src="data:image\/webp;base64,/g)||[]).length>=2,
 'categories photos':js.includes('afm-cat')&&js.includes('data-catbtn'),
 'grille produits':js.includes('afm-grid')&&js.includes('afm-card'),
 'roue':js.includes('afm-wheel')&&js.includes('Félicitations'),
 'coffre':js.includes('afm-chest'),
 'grattage':js.includes('afm-scratch'),
 'salutations':js.includes('afm-welcome-word')&&js.includes('Bienvenue'),
 'pas de bouton de rejeu':!js.includes('Rejouer les animations'),
 'mangue seule dispo':js.includes('Mangue séchée')&&js.includes('Rupture de stock'),
};
Object.entries(points).forEach(([k,v])=>{console.log((v?'OK  ':'FAIL')+' '+k);assert(v,k)});
console.log('checklist',Object.keys(points).length,'points OK');
