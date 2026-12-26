/* YouMeClub member client: same-origin Cloudflare API, no passwords in browser storage. */
(() => {
 const POLICY='2026-12-13';
 const baseRender=renderPage;
 const oldBind=bindMemberForms;
 const oldAuth=authPage;
 const escape=esc;
 const errors={
  VERIFY_EMAIL:['Confirm your email before signing in.','   .'],
  TOKEN_INVALID:['This link has expired or has already been used. Request a new email.','   .   .'],
  EMAIL_UNAVAILABLE:['The email could not be sent. Try sending a new confirmation email shortly.','  .      .'],
  INVALID_EMAIL:['Enter a valid email address.','  .'],
  PASSWORD_REQUIRED:['Use a password between 12 and 128 characters.',' 12~128 .'],
  DELETE_CONFIRMATION_REQUIRED:['Enter your password and confirm account deletion.','    .']
 };
 const message=e=>errors[e.message]?T(errors[e.message]):apiError(e);
 const ready=()=>!!capabilities?.accountsEnabled;
 const button=(text)=>'<button class="btn primary block" type="submit" '+(ready()?'':'disabled')+'>'+text+'</button>';
 serverNotice=function(){
  if(!apiChecked)return '<p class="billing-note" role="status">'+L('Checking account availability…','    …')+'</p>';
  return '<p class="billing-note" role="status">'+(ready()?L('Free profiles are open. Confirm your email before signing in. Card checkout is open for 1-month, 6-month and 1-year plans.','    .    .     .'):L('Account registration is being connected. You can browse companions and listen to samples now.','   .        .'))+'</p>';
 };
 authPage=function(signup=false,q=new URLSearchParams()){
  if(!ready())return oldAuth(signup,q);
  const chosen=q.get('companion');
  return head(L('Your YouMeClub',' YouMeClub'),signup?L('Make yourself at home.','  .'):L('Welcome back.','  .'))+
   '<div class="wrap member-layout"><div>'+serverNotice()+'<form id="authForm" class="form">'+
   '<div class="field"><label for="memberEmail">'+L('Email','')+'</label><input id="memberEmail" name="email" type="email" maxlength="254" required autocomplete="email"></div>'+
   '<div class="field"><label for="memberPassword">'+L('Password','')+'</label><input id="memberPassword" name="password" type="password" '+(signup?'minlength="12"':'')+' maxlength="128" required autocomplete="'+(signup?'new-password':'current-password')+'"><p class="small">'+L('Use 12–128 characters and a password you do not use elsewhere.','12~128,      .')+'</p></div>'+
   (signup?profileFields({companion:C.some(c=>c.slug===chosen)?chosen:'emma'})+
   '<label class="check"><input type="checkbox" name="adult" required><span>'+L('I am 18 or older and understand every companion is fictional AI.',' 18     AI .')+'</span></label>'+
   '<label class="check"><input type="checkbox" name="acceptedTerms" required><span>'+L('I agree to the membership terms and have read the privacy notice. Creating a profile does not purchase call time.','     .      .')+'</span></label>'+
   '<p><a href="#/terms">'+L('Terms',' ')+'</a> · <a href="#/privacy">'+L('Privacy','')+'</a></p>':'')+
   button(signup?L('Create my profile',''):L('Sign in',''))+
   '<p id="authStatus" class="form-status" role="status"></p></form>'+
   '<p><a href="#/'+(signup?'login':'signup')+'">'+(signup?L('Already have an account? Sign in','  ? '):L('Create a free profile',' '))+'</a></p>'+
   '<p><a href="#/forgot">'+L('Forgot your password?',' ?')+'</a> · <a href="#/verify">'+L('Resend email confirmation','   ')+'</a></p></div>'+
   '<aside class="request-side"><h2>'+L('Your companion.<br>Your choices.',' ,<br> .')+'</h2><p>'+L('Save your chosen AI companion, nickname, and interests. Edit your profile or delete your account at any time.','AI ·· .       .')+'</p><a class="btn" href="#/demo">'+L('Try the free demo','  ')+'</a></aside></div>';
 };
 accountPage=function(){
  if(!member)return authPage(false);
  return head(L('My YouMeClub',' YouMeClub'),escape(member.profile.nickname)+L('’s place',' '))+
   '<div class="wrap member-layout"><div><form id="profileForm" class="form"><h2>'+L('My profile',' ')+'</h2>'+
   profileFields(member.profile)+'<button class="btn primary" type="submit">'+L('Save profile',' ')+'</button><p id="profileStatus" role="status"></p></form>'+
   '<button class="btn" id="memberLogout" style="margin:24px 0">'+L('Sign out','')+'</button>'+
   '<details class="form"><summary>'+L('Delete my account',' ')+'</summary><form id="deleteAccountForm"><p>'+L('This permanently removes your profile and signs you out on every device.','     .')+'</p><div class="field"><label for="deletePassword">'+L('Current password',' ')+'</label><input id="deletePassword" type="password" name="password" required maxlength="128" autocomplete="current-password"></div><label class="check"><input name="confirm" type="checkbox" required><span>'+L('Delete my account and profile permanently.','   .')+'</span></label><button class="btn" type="submit">'+L('Delete account','')+'</button><p id="deleteStatus" role="status"></p></form></details></div>'+
   '<aside class="request-side"><h2>'+L('Your profile is saved.',' .')+'</h2><p>'+escape(member.email)+'</p><p>'+L('Email confirmed.','  .')+'</p><div class="account-stat"><span>'+L('Call balance',' ')+'</span><strong>0 '+L('minutes','')+'</strong><p>'+L('Card checkout is open. Creating a profile does not activate paid calls or conversation memory.','      .        .')+'</p></div><a class="btn primary" href="#/demo">'+L('Free demo',' ')+'</a></aside></div>';
 };
 function emailPage(page,q){
  if(!ready())return head(L('Your account',' '),L('Member access is being prepared.','   .'))+'<div class="wrap narrow">'+serverNotice()+'<a class="btn" href="#/demo">'+L('Try the free demo','  ')+'</a></div>';
  const token=q.get('token')||'';
  const reset=page==='reset',verify=page==='verify'&&!!token;
  const title=reset?L('Choose a new password.','  .'):verify?L('Confirm your email.',' .'):page==='verify'?L('Check your inbox.',' .'):L('Reset your password.',' .');
  return head(L('Your account',' '),title)+'<div class="wrap narrow">'+serverNotice()+
   '<form class="form" id="emailActionForm" data-page="'+page+'">'+
   (reset?'<div class="field"><label for="newPassword">'+L('New password',' ')+'</label><input id="newPassword" name="password" type="password" minlength="12" maxlength="128" required autocomplete="new-password"></div>':
   verify?'<p>'+L('Confirm this email address for your YouMeClub account.','   YouMeClub    .')+'</p>':
   '<p>'+L('Enter your email to request a fresh link. If an eligible account exists, we will send instructions.','    .      .')+'</p><div class="field"><label for="recoveryEmail">'+L('Email','')+'</label><input id="recoveryEmail" name="email" type="email" required maxlength="254" autocomplete="email"></div>')+
   button(reset?L('Save new password','  '):verify?L('Confirm email',' '):L('Send email',' '))+
   '<p id="emailStatus" role="status"></p></form><p><a href="#/login">'+L('Back to sign in',' ')+'</a></p></div>';
 }
 bindMemberForms=function(){
  oldBind();
  const auth=$('#authForm');
  if(auth)auth.onsubmit=async event=>{
   event.preventDefault();if(!ready())return;
   const data=new FormData(auth),signup=!!auth.elements.nickname,submit=auth.querySelector('[type=submit]'),status=$('#authStatus');
   submit.disabled=true;status.textContent=L('Please wait…',' …');
   try{
    const payload={email:data.get('email'),password:data.get('password')};
    if(signup)Object.assign(payload,{adult:data.get('adult')==='on',acceptedTermsVersion:data.get('acceptedTerms')==='on'?POLICY:null,profile:readProfile(auth)});
    const value=await api(signup?'/register':'/login','POST',payload);auth.reset();
    if(signup){location.hash='/verify';return;}
    member=value.user;renderShell();location.hash='/account';renderPage(route(),false);
   }catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
  const profile=$('#profileForm');
  if(profile)profile.onsubmit=async event=>{
   event.preventDefault();const submit=profile.querySelector('[type=submit]'),status=$('#profileStatus');submit.disabled=true;
   try{member=(await api('/profile','PATCH',readProfile(profile))).user;
// Final pricing: five cards, Railbed checkout, selection follows click.
const PAY_LINK_1M='https://pay.railbed.io/c/55erftdgav';
const PAY_LINK_LONG='https://pay.railbed.io/c/dqs8mvhey4';
planCards=function(){
 const monthly=MEMBERSHIP_PLANS.map((p,i)=>`<article class="plan ${i===1?'featured':''}" tabindex="0"><div class="plan-tag">${i===1?'Recommended':'Membership'}</div><h3>${p.minutes} Minutes</h3><div class="price">${money(p.price)}<small> / month</small></div><div class="per">Single month, paid once</div><ul><li>${p.minutes} minutes each membership month</li><li>Choose your AI companion voice</li><li>Adults 18+</li><li>No automatic renewal</li></ul><a class="btn ${i===1?'primary':''}" href="${PAY_LINK_1M}">Pay by card</a></article>`).join('');
 const termCard=(months,discount)=>`<article class="plan" tabindex="0"><div class="plan-tag">Save ${discount}%</div><h3>${months} Months</h3><div class="price">Save ${discount}%<small> upfront</small></div><div class="per">Paid once for ${months} months</div><ul>${MEMBERSHIP_PLANS.map(p=>`<li>${p.minutes} minutes — ${{6:{30:'$102.60',100:'$279.30',200:'$507.30'},12:{30:'$194.40',100:'$529.20',200:'$961.20'}}[months][p.minutes]}</li>`).join('')}<li>Minutes refresh each membership month</li><li>No automatic renewal</li></ul><a class="btn" href="${PAY_LINK_LONG}">Pay by card</a></article>`;
 return `<div class="pricing-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${monthly}${termCard(6,5)}${termCard(12,10)}</div>`;
};
membershipNotes=function(){return `<div class="billing-note"><strong>Pay once. No automatic renewal.</strong><p>30 minutes: $18 per membership month. 100 minutes: $49. 200 minutes: $89. Save 5% with six months prepaid; save 10% with one year prepaid. Minutes refresh each membership month and do not roll over. Card checkout is open. All refunds are paid in USDC (a U.S. dollar stablecoin) to a Polygon wallet address you provide; refunds are not returned to your payment card.</p></div>`;};
document.addEventListener('click',e=>{
 const card=e.target.closest('.pricing-grid .plan'); if(!card)return;
 document.querySelectorAll('.pricing-grid .plan').forEach(c=>{c.classList.remove('featured');const b=c.querySelector('.btn');if(b)b.classList.remove('primary');});
 card.classList.add('featured');const btn=card.querySelector('.btn');if(btn)btn.classList.add('primary');
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 const card=e.target.closest&&e.target.closest('.pricing-grid .plan'); if(!card||e.target.closest('a'))return;
 e.preventDefault();card.click();
});
// Remove any language button, keep header English only.
const __shellBase=renderShell;
renderShell=function(){__shellBase();document.querySelectorAll('.lang,[data-lang],#language,#langToggle').forEach(e=>e.remove());};

renderShell();renderPage(route(),false);$('#profileStatus').textContent=L('Your profile is saved.',' .');}catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
  const deletion=$('#deleteAccountForm');
  if(deletion)deletion.onsubmit=async event=>{
   event.preventDefault();const data=new FormData(deletion),submit=deletion.querySelector('[type=submit]'),status=$('#deleteStatus');submit.disabled=true;
   try{await api('/account','DELETE',{password:data.get('password'),confirm:data.get('confirm')==='on'?'DELETE':''});deletion.reset();member=null;renderShell();location.hash='/login';renderPage(route(),false);$('#authStatus').textContent=L('Your account and profile were deleted.','  .');}catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
  const form=$('#emailActionForm');
  if(form)form.onsubmit=async event=>{
   event.preventDefault();if(!ready())return;
   const page=form.dataset.page,token=route().query.get('token')||'',data=new FormData(form),submit=form.querySelector('[type=submit]'),status=$('#emailStatus');
   const path=page==='reset'?'/reset-password':page==='verify'&&token?'/verify-email':page==='verify'?'/resend-verification':'/request-password-reset';
   submit.disabled=true;
   try{
    await api(path,'POST',page==='reset'?{token,password:data.get('password')}:token?{token}:{email:data.get('email')});form.reset();
    if(path==='/verify-email'||path==='/reset-password'){
     if(path==='/reset-password')member=null;
     history.replaceState(null,'',location.pathname+location.search+'#/login');
// Final pricing: five cards, Railbed checkout, selection follows click.
const PAY_LINK_1M='https://pay.railbed.io/c/55erftdgav';
const PAY_LINK_LONG='https://pay.railbed.io/c/dqs8mvhey4';
planCards=function(){
 const monthly=MEMBERSHIP_PLANS.map((p,i)=>`<article class="plan ${i===1?'featured':''}" tabindex="0"><div class="plan-tag">${i===1?'Recommended':'Membership'}</div><h3>${p.minutes} Minutes</h3><div class="price">${money(p.price)}<small> / month</small></div><div class="per">Single month, paid once</div><ul><li>${p.minutes} minutes each membership month</li><li>Choose your AI companion voice</li><li>Adults 18+</li><li>No automatic renewal</li></ul><a class="btn ${i===1?'primary':''}" href="${PAY_LINK_1M}">Pay by card</a></article>`).join('');
 const termCard=(months,discount)=>`<article class="plan" tabindex="0"><div class="plan-tag">Save ${discount}%</div><h3>${months} Months</h3><div class="price">Save ${discount}%<small> upfront</small></div><div class="per">Paid once for ${months} months</div><ul>${MEMBERSHIP_PLANS.map(p=>`<li>${p.minutes} minutes — ${{6:{30:'$102.60',100:'$279.30',200:'$507.30'},12:{30:'$194.40',100:'$529.20',200:'$961.20'}}[months][p.minutes]}</li>`).join('')}<li>Minutes refresh each membership month</li><li>No automatic renewal</li></ul><a class="btn" href="${PAY_LINK_LONG}">Pay by card</a></article>`;
 return `<div class="pricing-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${monthly}${termCard(6,5)}${termCard(12,10)}</div>`;
};
membershipNotes=function(){return `<div class="billing-note"><strong>Pay once. No automatic renewal.</strong><p>30 minutes: $18 per membership month. 100 minutes: $49. 200 minutes: $89. Save 5% with six months prepaid; save 10% with one year prepaid. Minutes refresh each membership month and do not roll over. Card checkout is open. All refunds are paid in USDC (a U.S. dollar stablecoin) to a Polygon wallet address you provide; refunds are not returned to your payment card.</p></div>`;};
document.addEventListener('click',e=>{
 const card=e.target.closest('.pricing-grid .plan'); if(!card)return;
 document.querySelectorAll('.pricing-grid .plan').forEach(c=>{c.classList.remove('featured');const b=c.querySelector('.btn');if(b)b.classList.remove('primary');});
 card.classList.add('featured');const btn=card.querySelector('.btn');if(btn)btn.classList.add('primary');
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 const card=e.target.closest&&e.target.closest('.pricing-grid .plan'); if(!card||e.target.closest('a'))return;
 e.preventDefault();card.click();
});
// Remove any language button, keep header English only.
const __shellBase=renderShell;
renderShell=function(){__shellBase();document.querySelectorAll('.lang,[data-lang],#language,#langToggle').forEach(e=>e.remove());};

renderShell();renderPage(route(),false);
     $('#authStatus').textContent=path==='/verify-email'?L('Email confirmed. You can sign in now.','  . .'):L('Password updated. Sign in with your new password.',' .   .');
    }else status.textContent=L('If an eligible account exists, an email is on its way. Check your inbox and spam folder.','    .   .');
   }catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
 };
 privacyBody=function(){
  return '<p>'+L('Account privacy notice · December 27, 2026.','   · 2026 12 13.')+'</p>'+
   '<h2>'+L('Your account',' ')+'</h2><p>'+L('We use your email, password, nickname, chosen companion, relationship preference, optional interests, and memory preference to operate your account. Your email and profile are encrypted in the database. Passwords use salted hashes with a separate server secret. Your browser receives a secure session cookie valid for up to seven days; passwords and personal profiles are not stored in local storage.','   ···· · ·  .             .   7            .')+'</p>'+
   '<h2>'+L('Email and security',' ')+'</h2><p>'+L('Cloudflare processes account data and sends confirmation and password recovery emails from our domain. Confirmation links expire after 24 hours and reset links after 30 minutes. We use short-lived, pseudonymous request counters to limit abuse. Expired sessions, tokens, and counters are removed daily. Unconfirmed accounts are removed after seven days.','Cloudflare      ·   .   24,    30  .          .  ··      7  .')+'</p>'+
   '<h2>'+L('Your choices',' ')+'</h2><p>'+L('Edit your profile and memory preference in My profile. You can permanently delete your account there after confirming your password. This removes the account, profile, and sign-in sessions. Selecting memory does not activate recording or live conversation memory. Your saved character shortlist and language preference are separate browser settings.','       .      ··  .        .        .')+'</p>'+
   '<h2>'+L('Calls and payments',' ')+'</h2><p>'+L('The website does not access your microphone. The phone demo has its own age and recording/transcription consent prompts. A website profile is not linked to phone conversation memory yet. Card payments are processed by our checkout provider; we do not collect or store card numbers on this website. For privacy requests contact hello@youmeclub.com.','   .     ·  .        .       .   hello@youmeclub.com .')+'</p>';
 };
 termsBody=function(){
  return '<p>'+L('Membership terms · December 27, 2026.','  · 2026 12 13.')+'</p><h2>'+L('AI companionship for adults','  AI ')+'</h2><p>'+
   L('YouMeClub is for adults aged 18 and over. All companions are fictional adult AI characters. The service provides non-explicit friendship and romance, not human matchmaking, therapy, professional advice, or emergency support.','YouMeClub  18   .     AI .         ·· ·   .')+'</p><h2>'+L('Accounts and phone demo','   ')+'</h2><p>'+
   L('A free profile requires a valid email, email confirmation, and agreement to these terms. You are responsible for keeping your password private. The phone demo lasts up to three minutes and requires age confirmation and recording/transcription consent during the call. Carrier charges may apply. Creating a profile does not purchase minutes or activate paid service.','     ,    .   .    3     ·  .     .         .')+'</p><h2>'+L('Paid membership terms','  ')+'</h2><p>'+
   L('Card checkout is open. Prices are $18 for 30 minutes, $49 for 100 minutes, and $89 for 200 minutes per membership month. Six months prepaid saves 5%; one year prepaid saves 10%. Minutes refresh each membership month and do not roll over. No automatic renewal. Applicable taxes must be shown before purchase.','    .   30 $18, 100 $49, 200 $89. 6  5%, 1  10%       .   .     .')+'</p><h2>'+L('Cancellation and refunds',' ')+'</h2><p>'+
   L('Ordinary cancellation keeps access through the current membership month. Refunds cover future full membership months that have not started, using the discounted amount actually paid. If you request within seven days and have used no paid benefit, a full refund applies. Duplicate charges, service not supplied, material failures, and mandatory legal rights are handled separately. All refunds are paid in USDC (a U.S. dollar stablecoin) to a Polygon wallet address you provide; refunds are not returned to your payment card. If you are in immediate danger call 911. If you are in crisis in the United States, call or text 988. YouMeClub is not an emergency, medical, or therapy service. Calls are recorded and transcribed only after consent at the start of the call. Operator: Shinyoung Sang Sa, Representative Shin Jung Woo, 15, Sangam-ro 15-gil, Gangdong-gu, Seoul 05262, Republic of Korea. Contact hello@youmeclub.com to cancel or request a refund; we reply to confirm and the cancellation takes effect at the end of the current membership month unless a refund rule above applies.','                .   7        .  ·· ·   . hello@youmeclub.com .')+'</p>';
 };
 renderPage=function(r=route(),focus=true){
  if(['verify','forgot','reset'].includes(r.page)){
   $('#main').innerHTML=emailPage(r.page,r.query);document.title='Your account · YouMeClub';bindMemberForms();
   if(focus){window.scrollTo({top:0,behavior:'instant'});$('#main h1')?.focus({preventScroll:true});}
  }else baseRender(r,focus);
  const notice=$('#notice');
  if(notice)notice.innerHTML='<strong>AI PARTNERS & FRIENDS · 18+</strong> · '+L('Explore the voices. Try the phone demo. Card checkout is open for 1-month, 6-month and 1-year plans.','    .     .');
 };
 
// Final pricing: five cards, Railbed checkout, selection follows click.
const PAY_LINK_1M='https://pay.railbed.io/c/55erftdgav';
const PAY_LINK_LONG='https://pay.railbed.io/c/dqs8mvhey4';
planCards=function(){
 const monthly=MEMBERSHIP_PLANS.map((p,i)=>`<article class="plan ${i===1?'featured':''}" tabindex="0"><div class="plan-tag">${i===1?'Recommended':'Membership'}</div><h3>${p.minutes} Minutes</h3><div class="price">${money(p.price)}<small> / month</small></div><div class="per">Single month, paid once</div><ul><li>${p.minutes} minutes each membership month</li><li>Choose your AI companion voice</li><li>Adults 18+</li><li>No automatic renewal</li></ul><a class="btn ${i===1?'primary':''}" href="${PAY_LINK_1M}">Pay by card</a></article>`).join('');
 const termCard=(months,discount)=>`<article class="plan" tabindex="0"><div class="plan-tag">Save ${discount}%</div><h3>${months} Months</h3><div class="price">Save ${discount}%<small> upfront</small></div><div class="per">Paid once for ${months} months</div><ul>${MEMBERSHIP_PLANS.map(p=>`<li>${p.minutes} minutes — ${{6:{30:'$102.60',100:'$279.30',200:'$507.30'},12:{30:'$194.40',100:'$529.20',200:'$961.20'}}[months][p.minutes]}</li>`).join('')}<li>Minutes refresh each membership month</li><li>No automatic renewal</li></ul><a class="btn" href="${PAY_LINK_LONG}">Pay by card</a></article>`;
 return `<div class="pricing-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${monthly}${termCard(6,5)}${termCard(12,10)}</div>`;
};
membershipNotes=function(){return `<div class="billing-note"><strong>Pay once. No automatic renewal.</strong><p>30 minutes: $18 per membership month. 100 minutes: $49. 200 minutes: $89. Save 5% with six months prepaid; save 10% with one year prepaid. Minutes refresh each membership month and do not roll over. Card checkout is open. All refunds are paid in USDC (a U.S. dollar stablecoin) to a Polygon wallet address you provide; refunds are not returned to your payment card.</p></div>`;};
document.addEventListener('click',e=>{
 const card=e.target.closest('.pricing-grid .plan'); if(!card)return;
 document.querySelectorAll('.pricing-grid .plan').forEach(c=>{c.classList.remove('featured');const b=c.querySelector('.btn');if(b)b.classList.remove('primary');});
 card.classList.add('featured');const btn=card.querySelector('.btn');if(btn)btn.classList.add('primary');
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 const card=e.target.closest&&e.target.closest('.pricing-grid .plan'); if(!card||e.target.closest('a'))return;
 e.preventDefault();card.click();
});
// Remove any language button, keep header English only.
const __shellBase=renderShell;
renderShell=function(){__shellBase();document.querySelectorAll('.lang,[data-lang],#language,#langToggle').forEach(e=>e.remove());};

renderShell();renderPage(route(),false);
})();
