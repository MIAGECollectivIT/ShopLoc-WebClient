export const DPO_EMAIL = 'collectivitcontact@gmail.com';

const DPO_SUBJECT = 'Demande RGPD — Données personnelles';

const DPO_BODY = `Bonjour,

Je souhaite exercer un droit relatif à mes données personnelles dans le cadre du RGPD :

- Type de demande (rayer les mentions inutiles) : Accès / Rectification / Effacement / Limitation / Opposition / Portabilité
- Nom et prénom : 
- Adresse email associée au compte ShopLoc : 
- Précisions sur ma demande : 

Cordialement,`;

export const DPO_MAILTO = `mailto:${DPO_EMAIL}?subject=${encodeURIComponent(DPO_SUBJECT)}&body=${encodeURIComponent(DPO_BODY)}`;
