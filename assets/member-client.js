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
  INVALID_LOGIN:['Sign-in failed. The email or password is incorrect. Check Caps Lock. New to YouMeClub? You must create a free profile first — use the Join free button below. Already joined? Use Forgot your password.',''],
  TRY_LATER:['Too many attempts. Please wait 15 minutes and try again.',''],
  REGISTRATION_FIELDS_REQUIRED:['Sign-up failed. Complete every field, use a password of 12-128 characters, and tick both boxes.',''],
  INVALID_PROFILE:['Sign-up failed. Choose a nickname, companion, and relationship preference.',''],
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
   '<div class="wrap member-layout"><div>'+serverNotice()+(signup?'<div class="billing-note"><strong>Joining is free. Three steps:</strong><p>1. Fill in this form and press Create my profile. 2. Open the confirmation email we send you and confirm. 3. Sign in with the same email and password.</p></div>':'<div class="billing-note"><strong>New to YouMeClub?</strong><p>You need a free profile before you can sign in. Signing in alone does not create an account.</p><p><a class="btn primary" href="#/signup">Join free — create my profile</a></p><p>Already joined and confirmed your email? Sign in below.</p></div>')+'<form id="authForm" class="form">'+
   '<div class="field"><label for="memberEmail">'+L('Email','')+'</label><input id="memberEmail" name="email" type="email" maxlength="254" required autocomplete="email"></div>'+
   '<div class="field"><label for="memberPassword">'+L('Password','')+'</label><input id="memberPassword" name="password" type="password" '+(signup?'minlength="12"':'')+' maxlength="128" required autocomplete="'+(signup?'new-password':'current-password')+'"><label class="check"><input type="checkbox" data-show-password="memberPassword"><span>Show password</span></label><p class="small">'+L('Use 12–128 characters and a password you do not use elsewhere.','12~128,      .')+'</p></div>'+
   (signup?profileFields({companion:C.some(c=>c.slug===chosen)?chosen:'emma'})+
   '<label class="check"><input type="checkbox" name="adult" required><span>'+L('I am 18 or older and understand every companion is fictional AI.',' 18     AI .')+'</span></label>'+
   '<label class="check"><input type="checkbox" name="acceptedTerms" required><span>'+L('I agree to the membership terms and have read the privacy notice. Creating a profile does not purchase call time.','     .      .')+'</span></label>'+
   '<p><a href="#/terms">'+L('Terms',' ')+'</a> · <a href="#/privacy">'+L('Privacy','')+'</a></p>':'')+
   button(signup?L('Create my profile',''):L('Sign in',''))+
   '<p id="authStatus" class="form-status" role="status"></p></form>'+
   '<p><a class="btn" href="#/'+(signup?'login':'signup')+'">'+(signup?L('Already have an account? Sign in','  ? '):L('Join free — create my profile',' '))+'</a></p>'+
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
   '<aside class="request-side"><h2>'+L('Your profile is saved.',' .')+'</h2><p>'+escape(member.email)+'</p><p>'+L('Email confirmed.','  .')+'</p><div class="account-stat"><span>'+L('Call balance',' ')+'</span><strong>'+L('Checking…','')+'</strong><p>'+L('Card checkout is open. Creating a profile does not activate paid calls or conversation memory.','      .        .')+'</p></div><a class="btn primary" href="#/demo">'+L('Free demo',' ')+'</a></aside></div>';
 };
 function emailPage(page,q){
  if(!ready())return head(L('Your account',' '),L('Member access is being prepared.','   .'))+'<div class="wrap narrow">'+serverNotice()+'<a class="btn" href="#/demo">'+L('Try the free demo','  ')+'</a></div>';
  const token=q.get('token')||'';
  const reset=page==='reset',verify=page==='verify'&&!!token;
  const title=reset?L('Choose a new password.','  .'):verify?L('Confirm your email.',' .'):page==='verify'?L('Check your inbox.',' .'):L('Reset your password.',' .');
  return head(L('Your account',' '),title)+'<div class="wrap narrow">'+serverNotice()+
   '<form class="form" id="emailActionForm" data-page="'+page+'">'+
   (reset?'<div class="field"><label for="newPassword">'+L('New password',' ')+'</label><input id="newPassword" name="password" type="password" minlength="12" maxlength="128" required autocomplete="new-password"><label class="check"><input type="checkbox" data-show-password="newPassword"><span>Show password</span></label></div>':
   verify?'<p data-auto-verify>'+L('Confirming your email… If nothing happens, press Confirm email below.','   YouMeClub    .')+'</p>':
   '<p>'+L('Enter your email to request a fresh link. If an eligible account exists, we will send instructions.','    .      .')+'</p><div class="billing-note"><strong>Never joined YouMeClub?</strong><p>No email will arrive, because there is no account to reset. Create a free profile first.</p><p><a class="btn primary" href="#/signup">Join free — create my profile</a></p></div><div class="field"><label for="recoveryEmail">'+L('Email','')+'</label><input id="recoveryEmail" name="email" type="email" required maxlength="254" autocomplete="email"></div>')+
   button(reset?L('Save new password','  '):verify?L('Confirm email',' '):L('Send email',' '))+
   '<p id="emailStatus" role="status"></p></form><p><a href="#/login">'+L('Back to sign in',' ')+'</a></p></div>';
 }
 bindMemberForms=function(){
  oldBind();
  const auth=$('#authForm');
  if(auth)auth.onsubmit=async event=>{
   event.preventDefault();if(!ready())return;
   const data=new FormData(auth),signup=!!auth.elements.nickname,submit=auth.querySelector('[type=submit]'),status=$('#authStatus');
   submit.disabled=true;status.className='form-status';status.textContent=signup?'Creating your profile…':'Signing in…';
   try{
    const payload={email:data.get('email'),password:data.get('password')};
    if(signup)Object.assign(payload,{adult:data.get('adult')==='on',acceptedTermsVersion:data.get('acceptedTerms')==='on'?POLICY:null,profile:readProfile(auth)});
    const value=await api(signup?'/register':'/login','POST',payload);auth.reset();
    if(signup){location.hash='/verify';renderPage({page:'verify',query:new URLSearchParams()},false);const st=$('#emailStatus');if(st){st.className='form-status';st.textContent='Thank you — your profile was created. We sent a confirmation email. Open it and confirm your email, then sign in. If it does not arrive in a few minutes, check spam or resend below.';}return;}
    member=value.user;renderShell();location.hash='/account';renderPage(route(),false);
   }catch(error){status.className='form-status error';status.textContent=message(error);}finally{submit.disabled=false;}
  };
  const profile=$('#profileForm');
  if(profile)profile.onsubmit=async event=>{
   event.preventDefault();const submit=profile.querySelector('[type=submit]'),status=$('#profileStatus');submit.disabled=true;
   try{member=(await api('/profile','PATCH',readProfile(profile))).user;
$('#profileStatus').textContent=L('Your profile is saved.',' .');}catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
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
   if(page==='verify'&&token&&form.querySelector('[data-auto-verify]')&&!form.dataset.autoDone){form.dataset.autoDone='1';setTimeout(()=>form.requestSubmit(),50);}
   const path=page==='reset'?'/reset-password':page==='verify'&&token?'/verify-email':page==='verify'?'/resend-verification':'/request-password-reset';
   submit.disabled=true;status.className='form-status';status.textContent='Please wait…';
   try{
    await api(path,'POST',page==='reset'?{token,password:data.get('password')}:token?{token}:{email:data.get('email')});form.reset();
    if(path==='/verify-email'||path==='/reset-password'){
     if(path==='/reset-password')member=null;
     history.replaceState(null,'',location.pathname+location.search+'#/login');renderPage({page:'login',query:new URLSearchParams()},false);
     const st=$('#authStatus');if(st)st.textContent=path==='/verify-email'?L('Email confirmed. You can sign in now.','  . .'):L('Password updated. Sign in with your new password.',' .   .');
    }else status.textContent=L('Request received. If an eligible account exists for that email, a message is on its way. Check your inbox and spam folder. The link expires soon, so use the newest email. Still stuck? Email hello@youmeclub.com.','    .   .');
   }catch(error){status.className='form-status error';status.textContent=message(error);}finally{submit.disabled=false;}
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
   L('Card checkout is open. Prices are $18 for 30 minutes, $49 for 100 minutes, and $89 for 200 minutes per membership month. Six months prepaid saves 5%; one year prepaid saves 10%. Minutes refresh each membership month and do not roll over. No automatic renewal. Applicable taxes must be shown before purchase. Our checkout provider may add processing fees during checkout, so the final amount charged to your card may be higher than the plan price shown here (for example, an $18 plan may total more than $20). The final total is shown on the checkout page before you confirm payment; do not confirm if you do not agree to that total. After payment is confirmed, your chosen companion and minutes activate automatically on your account. To change companions during your term, email hello@youmeclub.com from your purchase email and we will switch your companion.','    .   30 $18, 100 $49, 200 $89. 6  5%, 1  10%       .   .     .')+'</p><h2>'+L('Cancellation and refunds',' ')+'</h2><p>'+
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
 
// Final pricing: five cards. Logged-in checkout auto-activates the chosen companion.
planCards=function(){
 const monthly=MEMBERSHIP_PLANS.map((p,i)=>`<article class="plan ${i===1?'featured':''}" tabindex="0"><div class="plan-tag">${i===1?'Recommended':'Membership'}</div><h3>${p.minutes} Minutes</h3><div class="price">${money(p.price)}<small> / month</small></div><div class="per">Single month, paid once</div><ul><li>${p.minutes} minutes each membership month</li><li>Your chosen AI companion, activated automatically after payment</li><li>Adults 18+</li><li>No automatic renewal</li></ul><button type="button" class="btn ${i===1?'primary':''}" data-checkout-plan="${p.minutes}-1">Pay by card</button></article>`).join('');
 const TERM_PRICES={6:{30:'$102.60',100:'$279.30',200:'$507.30'},12:{30:'$194.40',100:'$529.20',200:'$961.20'}};
 const termCard=(months,discount)=>`<article class="plan" tabindex="0"><div class="plan-tag">Save ${discount}%</div><h3>${months} Months</h3><div class="price">Save ${discount}%<small> upfront</small></div><div class="per">Paid once for ${months} months</div><fieldset class="term-minutes" style="border:0;margin:0;padding:0"><legend class="small">Minutes each month</legend>${MEMBERSHIP_PLANS.map(p=>`<label style="display:block;padding:.35rem 0"><input type="radio" name="term-minutes-${months}" value="${p.minutes}"${p.minutes===100?' checked':''}> ${p.minutes} minutes — ${TERM_PRICES[months][p.minutes]} total</label>`).join('')}</fieldset><ul><li>Minutes refresh each membership month</li><li>Your chosen AI companion, activated automatically after payment</li><li>No automatic renewal</li></ul><button type="button" class="btn" data-checkout-term="${months}">Pay by card</button></article>`;
 return `<div class="pricing-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${monthly}${termCard(6,5)}${termCard(12,10)}</div><p class="small" data-checkout-status role="status"></p><div class="billing-note"><strong>How payment works</strong><p>1. Sign in and choose your companion in your profile. 2. Pick a plan above and press Pay by card. 3. A secure checkout page opens — enter your card details there and confirm. You pay once for the plan you picked; there is no automatic renewal. Our checkout provider may add processing fees during checkout, so the final amount charged to your card may be higher than the plan price shown here (for example, an $18 plan may total more than $20). The final total is shown on the checkout page before you confirm payment; do not confirm if you do not agree to that total. As soon as payment is confirmed, your companion and minutes activate automatically on your account.</p></div>`;
};
membershipNotes=function(){return `<div class="billing-note"><strong>Pay once. No automatic renewal.</strong><p>Sign in first, choose your companion in your profile, then pay: your companion and minutes activate automatically once payment is confirmed. To change companions later, email hello@youmeclub.com from your purchase email and we will switch it. 30 minutes: $18 per membership month. 100 minutes: $49. 200 minutes: $89. Save 5% with six months prepaid; save 10% with one year prepaid. Minutes refresh each membership month and do not roll over. Our checkout provider may add processing fees during checkout, so the final amount charged to your card may be higher than the plan price shown here (for example, an $18 plan may total more than $20). The final total is shown on the checkout page before you confirm payment; do not confirm if you do not agree to that total. All refunds are paid in USDC (a U.S. dollar stablecoin) to a Polygon wallet address you provide; refunds are not returned to your payment card.</p></div>`;};
document.addEventListener('click',async e=>{
 const pay=e.target.closest&&e.target.closest('[data-checkout-plan],[data-checkout-term]');
 if(pay){
  e.preventDefault();
  const status=document.querySelector('[data-checkout-status]');
  if(!member){location.hash='/login';setTimeout(()=>{const st=document.querySelector('#authStatus');if(st)st.textContent='Sign in first, then choose your plan again to pay. New here? Use Join free above.';},50);return;}
  pay.disabled=true;if(status)status.textContent='Opening secure card checkout…';
  try{
   member=(await api('/me')).user;
   if(!member){location.hash='/login';return;}
   const term=pay.dataset.checkoutTerm;const picked=term?pay.closest('.plan')?.querySelector(`input[name="term-minutes-${term}"]:checked`):null;const plan=term?((picked?picked.value:'100')+'-'+term):pay.dataset.checkoutPlan;
   const value=await api('/checkout','POST',{plan,companion:member.profile.companion});
   if(value&&value.url){if(status)status.textContent='Opening secure card checkout — $'+(value.amount||'')+' USD. Press the card button on the next page, enter your card details, and confirm. You pay once; there is no automatic renewal.';location.href=value.url;return;}
   throw new Error('CHECKOUT_FAILED');
  }catch(error){pay.disabled=false;if(status)status.textContent='Checkout could not open. You have not been charged. Please try again, or email hello@youmeclub.com.';}
  return;
 }
 const card=e.target.closest&&e.target.closest('.pricing-grid .plan'); if(!card)return;
 document.querySelectorAll('.pricing-grid .plan').forEach(c=>{c.classList.remove('featured');const b=c.querySelector('.btn');if(b)b.classList.remove('primary');});
 card.classList.add('featured');const btn=card.querySelector('.btn');if(btn)btn.classList.add('primary');
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 const card=e.target.closest&&e.target.closest('.pricing-grid .plan'); if(!card||e.target.closest('a,button,input,label'))return;
 e.preventDefault();card.click();
});
// Account page: verified server entitlement and opt-in phone callback.
const __accountBase=accountPage;
accountPage=function(){
 const html=__accountBase();
 if(!member)return html;
 const viewer=member;
 setTimeout(async()=>{
  try{
   const value=await api('/me/entitlement');
   const box=document.querySelector('.account-stat');if(!box||member!==viewer)return;
   const ent=value&&value.entitlement;
   if(ent){const name=ent.companion.charAt(0).toUpperCase()+ent.companion.slice(1);
    const seconds=ent.remainingSeconds;
    if(!Number.isSafeInteger(seconds)||seconds<0){box.innerHTML='<span>Call balance</span><strong>Could not check</strong><p>Refresh this page, or email hello@youmeclub.com if you already paid.</p>';return;}
    const remaining=Math.floor(seconds/60)+' min '+(seconds%60)+' sec';
    box.innerHTML='<span>Available call time</span><strong>'+remaining+'</strong><p>'+escape(name)+' · '+ent.minutes+' minutes / month. Active until '+new Date(ent.ends_at*1000).toLocaleDateString('en-US')+'.</p>'+(seconds===0&&!value.callPending?'<p>No call time available. <a href="#/pricing">See plans</a>.</p>':'')+'<p>To change companions, email hello@youmeclub.com from your purchase email.</p>';
    if(value.callPending){box.innerHTML+='<p>A call is in progress or awaiting confirmation. Refresh this page after it ends. Your unused reserved time will return once the provider confirms the result.</p>';return;}
    if(seconds===0)return;
    if(!value.paidCallbackReady){box.innerHTML+='<p>Member phone calling is not enabled yet. For assistance, contact hello@youmeclub.com.</p>';return;}
    if(!value.phoneVerified){
     box.innerHTML+='<form id="phoneProofForm" class="form"><h3>Verify your phone</h3><p>A short verification call is required before your first paid callback. This does not use your plan minutes. Answer (213) 906-0308 and enter the six-digit code you hear.</p><label for="proofPhone">Your U.S. phone number</label><input id="proofPhone" name="phone" type="tel" autocomplete="tel" placeholder="+1 213 555 0100" required><label class="check"><input name="consent" type="checkbox" required><span>I request a verification call now to this phone number that I own.</span></label><button class="btn primary" type="submit">Verify my phone</button><p id="phoneProofStatus" role="status"></p></form>';
     const proofForm=box.querySelector('#phoneProofForm');if(!proofForm)return;
     proofForm.onsubmit=async event=>{
      event.preventDefault();const status=proofForm.querySelector('#phoneProofStatus'),submit=proofForm.querySelector('[type=submit]');const data=new FormData(proofForm),phone=String(data.get('phone')||'').replace(/[\s()-]/g,'');
      if(!/^\+1[2-9][0-9]{2}[2-9][0-9]{6}$/.test(phone)){status.textContent='Enter your U.S. phone number beginning with +1.';return;}
      submit.disabled=true;status.textContent='Requesting the verification call…';
      try{
       const result=await api('/call/verify-phone/start','POST',{phone,consent:data.get('consent')==='on'});
       if(!result.challengeId)throw new Error('CALL_PENDING_REVIEW');
       proofForm.innerHTML='<p>Answer the verification call. Enter the code within five minutes. Do not share it with anyone.</p><label for="proofCode">Six-digit code</label><input id="proofCode" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required><button class="btn primary" type="submit">Confirm phone</button><p id="phoneProofStatus" role="status"></p>';
       proofForm.onsubmit=async e=>{e.preventDefault();const code=String(new FormData(proofForm).get('code')||''),out=proofForm.querySelector('#phoneProofStatus'),confirm=proofForm.querySelector('[type=submit]');confirm.disabled=true;out.textContent='Checking code…';
        try{const confirmed=await api('/call/verify-phone/confirm','POST',{challengeId:result.challengeId,code});if(!confirmed.verified)throw new Error('PHONE_CODE_INVALID');proofForm.innerHTML='<p>Phone verified. Refresh your account to request your first paid call.</p><button type="button" class="btn primary" id="verifiedRefresh">Continue</button>';proofForm.querySelector('#verifiedRefresh').onclick=()=>renderPage(route(),false);}
        catch(error){out.textContent='The code is invalid, expired, or has too many attempts. Please check it. If necessary, refresh the account and try again later.';confirm.disabled=false;}
       };
      }catch(error){status.textContent=error.message==='TRY_LATER'?'Please wait before requesting another verification call.':'Could not confirm the verification call. Refresh your account or contact support before trying again.';}
     };
     return;
    }
    box.innerHTML+='<form id="paidCallbackForm" class="form"><h3>Talk to '+escape(name)+'</h3><p>Request a phone call from (213) 906-0308. The free incoming demo is separate. Only connected call time counts against your plan; a call can last up to two hours or your available balance.</p><label for="callbackPhone">Your verified U.S. phone number</label><input id="callbackPhone" name="phone" type="tel" autocomplete="tel" placeholder="+1 213 555 0100" required><label class="check"><input name="consent" type="checkbox" required><span>I am requesting an AI voice call now to my own verified phone number. I am 18 or older and consent to voice processing for this call.</span></label><button type="submit" class="btn primary">Call me</button><p role="status" id="callbackStatus"></p></form>';
    const form=box.querySelector('#paidCallbackForm');if(!form)return;
    form.onsubmit=async event=>{
     event.preventDefault();const status=form.querySelector('#callbackStatus'),submit=form.querySelector('[type=submit]');
     const data=new FormData(form),phone=String(data.get('phone')||'').replace(/[\s()-]/g,'');
     if(!/^\+1[2-9][0-9]{2}[2-9][0-9]{6}$/.test(phone)){status.textContent='Enter your verified U.S. phone number beginning with +1.';return;}
     submit.disabled=true;status.textContent='Requesting your call…';
     try{const result=await api('/call/request','POST',{phone,consent:data.get('consent')==='on'});if(!result.requested)throw new Error('CALL_PENDING_REVIEW');status.textContent='Your call was requested. Answer (213) 906-0308. Refresh this page after your call.';form.querySelector('input[name=phone]').value='';}
     catch(error){const safe={PHONE_VERIFICATION_REQUIRED:'Use your verified U.S. phone number.',NO_CALL_TIME:'No available call time. Refresh your balance.',CALL_NOT_AVAILABLE:'A call may already be in progress. Refresh your account.',CALL_PENDING_REVIEW:'The call result is pending. Do not request another call. Refresh your account or contact support.',CALL_DECLINED:'The call could not be placed. Refresh your balance before trying again.',PAYMENT_REVIEW_REQUIRED:'We could not confirm your payment status. Contact support.',TRY_LATER:'Please wait before requesting another call.'};status.textContent=safe[error.message]||'We could not confirm the call request. Refresh your account before trying again.';if(error.message==='PHONE_VERIFICATION_REQUIRED')submit.disabled=false;}
    };
   }else box.innerHTML='<span>Call balance</span><strong>0 minutes</strong><p>No active plan yet. Choose a plan below and pay by card; your companion activates automatically after payment.</p><a class="btn primary" href="#/pricing">See plans</a>';
  }catch(error){const box=document.querySelector('.account-stat');if(box&&member===viewer)box.innerHTML='<span>Call balance</span><strong>Could not check</strong><p>Refresh this page, or email hello@youmeclub.com if you already paid.</p>';}
 },0);
 return html;
};
// Remove any language button, keep header English only.
const __shellBase=renderShell;
renderShell=function(){__shellBase();document.querySelectorAll('.lang,[data-lang],#language,#langToggle').forEach(e=>{e.style.display='none'});const loginLink=document.querySelector('.member-login');if(loginLink&&loginLink.getAttribute&&loginLink.getAttribute('href')==='#/login')loginLink.textContent='Log in';};

// Forgot/verify links: render directly so a missed hashchange never looks dead.
document.addEventListener('click',e=>{
 const link=e.target.closest&&e.target.closest('a[href="#/forgot"],a[href="#/verify"]');
 if(!link)return;
 e.preventDefault();
 const typed=document.querySelector('#memberEmail')?.value||'';
 const page=link.getAttribute('href').slice(2);
 if(location.hash!=='#/'+page)history.pushState(null,'','#/'+page);
 renderPage({page,query:new URLSearchParams()},true);
 const email=document.querySelector('#recoveryEmail');
 if(email&&typed)email.value=typed;
 if(email)email.focus();
});
document.addEventListener('change',e=>{const t=e.target.closest&&e.target.closest('[data-show-password]');if(!t)return;const f=document.getElementById(t.dataset.showPassword);if(f)f.type=t.checked?'text':'password';});
renderShell();renderPage(route(),false);
})();
