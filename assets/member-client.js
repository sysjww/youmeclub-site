/* YouMeClub member client: same-origin Cloudflare API, no passwords in browser storage. */
(() => {
 const POLICY='2026-12-13';
 const baseRender=renderPage;
 const oldBind=bindMemberForms;
 const oldDemo=demoPage;
 const escape=esc;
 const errors={
  VERIFY_EMAIL:['Confirm your email before signing in.','이메일 인증 후 로그인해주세요.'],
  TOKEN_INVALID:['This link has expired or has already been used. Request a new email.','만료되었거나 이미 사용한 링크입니다. 새 이메일을 요청해주세요.'],
  EMAIL_UNAVAILABLE:['The email could not be sent. Try sending a new confirmation email shortly.','이메일을 보내지 못했습니다. 잠시 후 인증 메일을 다시 요청해주세요.'],
  INVALID_EMAIL:['Enter a valid email address.','이메일 주소를 확인해주세요.'],
  PASSWORD_REQUIRED:['Use a password between 12 and 128 characters.','비밀번호는 12~128자로 입력해주세요.'],
  DELETE_CONFIRMATION_REQUIRED:['Enter your password and confirm account deletion.','비밀번호를 입력하고 계정 삭제를 확인해주세요.']
 };
 const message=e=>errors[e.message]?T(errors[e.message]):apiError(e);
 const ready=()=>!!capabilities?.accountsEnabled;
 const button=(text)=>'<button class="btn primary block" type="submit" '+(ready()?'':'disabled')+'>'+text+'</button>';
 serverNotice=function(){
  if(!apiChecked)return '<p class="billing-note" role="status">'+L('Checking account availability…','회원 서비스 연결을 확인하고 있습니다…')+'</p>';
  return '<p class="billing-note" role="status">'+(ready()?L('Free profiles are open. Confirm your email before signing in. Card payments are closed.','무료 프로필을 만들 수 있습니다. 이메일 인증 후 로그인하세요. 카드 결제는 아직 열리지 않았습니다.'):L('Account registration is being connected. You can browse companions and listen to samples now.','회원가입 연결을 준비하고 있습니다. 대화 상대와 음성 샘플은 지금 살펴볼 수 있습니다.'))+'</p>';
 };
 authPage=function(signup=false,q=new URLSearchParams()){
  const chosen=q.get('companion');
  return head(L('Your YouMeClub','나의 YouMeClub'),signup?L('Make yourself at home.','나만의 공간을 만드세요.'):L('Welcome back.','다시 만나 반가워요.'))+
   '<div class="wrap member-layout"><div>'+serverNotice()+'<form id="authForm" class="form">'+
   '<div class="field"><label for="memberEmail">'+L('Email','이메일')+'</label><input id="memberEmail" name="email" type="email" maxlength="254" required autocomplete="email"></div>'+
   '<div class="field"><label for="memberPassword">'+L('Password','비밀번호')+'</label><input id="memberPassword" name="password" type="password" '+(signup?'minlength="12"':'')+' maxlength="128" required autocomplete="'+(signup?'new-password':'current-password')+'"><p class="small">'+L('Use 12–128 characters and a password you do not use elsewhere.','12~128자로, 다른 곳에서 쓰지 않는 비밀번호를 사용하세요.')+'</p></div>'+
   (signup?profileFields({companion:C.some(c=>c.slug===chosen)?chosen:'emma'})+
   '<label class="check"><input type="checkbox" name="adult" required><span>'+L('I am 18 or older and understand every companion is fictional AI.','만 18세 이상이며 모든 상대가 가상의 AI임을 이해합니다.')+'</span></label>'+
   '<label class="check"><input type="checkbox" name="acceptedTerms" required><span>'+L('I agree to the membership terms and have read the privacy notice. Creating a profile does not purchase call time.','이용 조건에 동의하며 개인정보 안내를 읽었습니다. 프로필 생성은 통화 시간 구매가 아닙니다.')+'</span></label>'+
   '<p><a href="#/terms">'+L('Terms','이용 조건')+'</a> · <a href="#/privacy">'+L('Privacy','개인정보')+'</a></p>':'')+
   button(signup?L('Create my profile','회원가입'):L('Sign in','로그인'))+
   '<p id="authStatus" class="form-status" role="status"></p></form>'+
   '<p><a href="#/'+(signup?'login':'signup')+'">'+(signup?L('Already have an account? Sign in','이미 계정이 있나요? 로그인'):L('Create a free profile','무료 회원가입'))+'</a></p>'+
   '<p><a href="#/forgot">'+L('Forgot your password?','비밀번호를 잊으셨나요?')+'</a> · <a href="#/verify">'+L('Resend email confirmation','인증 메일 다시 받기')+'</a></p></div>'+
   '<aside class="request-side"><h2>'+L('Your companion.<br>Your choices.','나의 짝꿍,<br>나의 선택.')+'</h2><p>'+L('Save your chosen AI companion, nickname, and interests. Edit your profile or delete your account at any time.','AI 짝꿍·호칭·관심사를 저장하세요. 언제든 프로필을 수정하거나 계정을 삭제할 수 있습니다.')+'</p><a class="btn" href="#/demo">'+L('Try the free demo','무료 데모 체험')+'</a></aside></div>';
 };
 accountPage=function(){
  if(!member)return authPage(false);
  return head(L('My YouMeClub','나의 YouMeClub'),escape(member.profile.nickname)+L('’s place','님의 공간'))+
   '<div class="wrap member-layout"><div><form id="profileForm" class="form"><h2>'+L('My profile','내 프로필')+'</h2>'+
   profileFields(member.profile)+'<button class="btn primary" type="submit">'+L('Save profile','프로필 저장')+'</button><p id="profileStatus" role="status"></p></form>'+
   '<button class="btn" id="memberLogout" style="margin:24px 0">'+L('Sign out','로그아웃')+'</button>'+
   '<details class="form"><summary>'+L('Delete my account','회원 탈퇴')+'</summary><form id="deleteAccountForm"><p>'+L('This permanently removes your profile and signs you out on every device.','프로필을 영구 삭제하고 모든 기기에서 로그아웃합니다.')+'</p><div class="field"><label for="deletePassword">'+L('Current password','현재 비밀번호')+'</label><input id="deletePassword" type="password" name="password" required maxlength="128" autocomplete="current-password"></div><label class="check"><input name="confirm" type="checkbox" required><span>'+L('Delete my account and profile permanently.','계정과 프로필을 영구 삭제합니다.')+'</span></label><button class="btn" type="submit">'+L('Delete account','탈퇴하기')+'</button><p id="deleteStatus" role="status"></p></form></details></div>'+
   '<aside class="request-side"><h2>'+L('Your profile is saved.','프로필을 저장했습니다.')+'</h2><p>'+escape(member.email)+'</p><p>'+L('Email confirmed.','이메일 인증 완료.')+'</p><div class="account-stat"><span>'+L('Call balance','대화 잔액')+'</span><strong>0 '+L('minutes','분')+'</strong><p>'+L('Card payments and paid access are not open. Creating a profile does not activate paid calls or conversation memory.','카드 결제와 유료 이용은 아직 열리지 않았습니다. 프로필 생성으로 유료 통화나 대화 기억이 개통되지는 않습니다.')+'</p></div><a class="btn primary" href="#/demo">'+L('Free demo','무료 데모')+'</a></aside></div>';
 };
 function emailPage(page,q){
  const token=q.get('token')||'';
  const reset=page==='reset',verify=page==='verify'&&!!token;
  const title=reset?L('Choose a new password.','새 비밀번호를 정하세요.'):verify?L('Confirm your email.','이메일을 인증하세요.'):page==='verify'?L('Check your inbox.','이메일을 확인하세요.'):L('Reset your password.','비밀번호를 재설정하세요.');
  return head(L('Your account','회원 계정'),title)+'<div class="wrap narrow">'+serverNotice()+
   '<form class="form" id="emailActionForm" data-page="'+page+'">'+
   (reset?'<div class="field"><label for="newPassword">'+L('New password','새 비밀번호')+'</label><input id="newPassword" name="password" type="password" minlength="12" maxlength="128" required autocomplete="new-password"></div>':
   verify?'<p>'+L('Confirm this email address for your YouMeClub account.','이 이메일 주소를 YouMeClub 회원 계정에서 사용하도록 인증합니다.')+'</p>':
   '<p>'+L('Enter your email to request a fresh link. If an eligible account exists, we will send instructions.','새 링크를 받을 이메일을 입력하세요. 해당하는 계정이 있으면 안내 메일을 보내드립니다.')+'</p><div class="field"><label for="recoveryEmail">'+L('Email','이메일')+'</label><input id="recoveryEmail" name="email" type="email" required maxlength="254" autocomplete="email"></div>')+
   button(reset?L('Save new password','새 비밀번호 저장'):verify?L('Confirm email','이메일 인증'):L('Send email','이메일 보내기'))+
   '<p id="emailStatus" role="status"></p></form><p><a href="#/login">'+L('Back to sign in','로그인으로 돌아가기')+'</a></p></div>';
 }
 bindMemberForms=function(){
  oldBind();
  const auth=$('#authForm');
  if(auth)auth.onsubmit=async event=>{
   event.preventDefault();if(!ready())return;
   const data=new FormData(auth),signup=!!auth.elements.nickname,submit=auth.querySelector('[type=submit]'),status=$('#authStatus');
   submit.disabled=true;status.textContent=L('Please wait…','잠시 기다려주세요…');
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
   try{member=(await api('/profile','PATCH',readProfile(profile))).user;renderShell();renderPage(route(),false);$('#profileStatus').textContent=L('Your profile is saved.','프로필을 저장했습니다.');}catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
  const deletion=$('#deleteAccountForm');
  if(deletion)deletion.onsubmit=async event=>{
   event.preventDefault();const data=new FormData(deletion),submit=deletion.querySelector('[type=submit]'),status=$('#deleteStatus');submit.disabled=true;
   try{await api('/account','DELETE',{password:data.get('password'),confirm:data.get('confirm')==='on'?'DELETE':''});deletion.reset();member=null;renderShell();location.hash='/login';renderPage(route(),false);$('#authStatus').textContent=L('Your account and profile were deleted.','계정과 프로필을 삭제했습니다.');}catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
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
     history.replaceState(null,'',location.pathname+location.search+'#/login');renderShell();renderPage(route(),false);
     $('#authStatus').textContent=path==='/verify-email'?L('Email confirmed. You can sign in now.','이메일 인증을 완료했습니다. 로그인해주세요.'):L('Password updated. Sign in with your new password.','비밀번호를 변경했습니다. 새 비밀번호로 로그인해주세요.');
    }else status.textContent=L('If an eligible account exists, an email is on its way. Check your inbox and spam folder.','해당하는 계정이 있으면 이메일을 보내드립니다. 받은편지함과 스팸함을 확인해주세요.');
   }catch(error){status.textContent=message(error);}finally{submit.disabled=false;}
  };
 };
 demoPage=function(){
  const html=oldDemo();
  return html+'<section class="wrap section"><div class="billing-note"><h2>'+L('Try a phone conversation.','전화 대화를 체험하세요.')+'</h2><p>'+L('Call the AI demo: up to 3 minutes. Adults 18+ only. Age confirmation and consent to recording and transcription are required during the call. Your carrier may charge for the call.','AI 전화 데모는 최대 3분이며 만 18세 이상만 이용할 수 있습니다. 통화 중 연령 확인과 녹음·전사 동의가 필요합니다. 통신사 요금이 발생할 수 있습니다.')+'</p><a class="btn primary" href="tel:+12139060308">'+L('Call demo · (213) 906-0308','데모 전화 · (213) 906-0308')+'</a><p><a href="tel:+12139060283">'+L('Questions · (213) 906-0283','상담 · (213) 906-0283')+'</a></p></div></section>';
 };
 privacyBody=function(){
  return '<p>'+L('Account privacy notice · December 13, 2026.','회원 개인정보 안내 · 2026년 12월 13일.')+'</p>'+
   '<h2>'+L('Your account','회원 계정')+'</h2><p>'+L('We use your email, password, nickname, chosen companion, relationship preference, optional interests, and memory preference to operate your account. Your email and profile are encrypted in the database. Passwords use salted hashes with a separate server secret. Your browser receives a secure session cookie valid for up to seven days; passwords and personal profiles are not stored in local storage.','계정 운영을 위해 이메일·비밀번호·호칭·짝꿍·원하는 관계·선택 관심사·기억 선택을 처리합니다. 이메일과 프로필은 데이터베이스에 암호화하며 비밀번호는 개별 솔트와 별도 서버 비밀값을 사용하는 해시로 저장합니다. 브라우저에는 최대 7일 유지되는 보안 세션 쿠키를 사용하며 로컬 저장소에 비밀번호나 개인 프로필을 저장하지 않습니다.')+'</p>'+
   '<h2>'+L('Email and security','이메일과 보안')+'</h2><p>'+L('Cloudflare processes account data and sends confirmation and password recovery emails from our domain. Confirmation links expire after 24 hours and reset links after 30 minutes. We use short-lived, pseudonymous request counters to limit abuse. Expired sessions, tokens, and counters are removed daily. Unconfirmed accounts are removed after seven days.','Cloudflare가 회원 데이터를 처리하고 당사 도메인의 인증·비밀번호 복구 메일을 발송합니다. 인증 링크는 24시간, 비밀번호 복구 링크는 30분 후 만료합니다. 남용 방지를 위해 짧은 기간 유지되는 가명 요청 횟수값을 사용합니다. 만료된 접속정보·인증값·요청 횟수는 매일 삭제하며 미인증 계정은 7일 후 삭제합니다.')+'</p>'+
   '<h2>'+L('Your choices','나의 선택')+'</h2><p>'+L('Edit your profile and memory preference in My profile. You can permanently delete your account there after confirming your password. This removes the account, profile, and sign-in sessions. Selecting memory does not activate recording or live conversation memory. Your saved character shortlist and language preference are separate browser settings.','내 프로필에서 개인정보와 기억 선택을 수정할 수 있습니다. 비밀번호를 확인한 후 회원 탈퇴하면 계정·프로필·접속정보를 영구 삭제합니다. 기억 선택만으로 녹음이나 실제 대화 기억을 개통하지 않습니다. 관심 상대 목록과 언어 선택은 별도의 브라우저 설정입니다.')+'</p>'+
   '<h2>'+L('Calls and payments','전화와 결제')+'</h2><p>'+L('The website does not access your microphone. The phone demo has its own age and recording/transcription consent prompts. A website profile is not linked to phone conversation memory yet. Card payments are closed and we do not collect card numbers. For privacy requests contact hello@youmeclub.com.','웹사이트는 마이크에 접근하지 않습니다. 전화 데모에서는 별도로 연령과 녹음·전사 동의를 확인합니다. 웹 프로필과 전화 대화 기억은 아직 연결되지 않았습니다. 카드 결제는 열리지 않았으며 카드번호를 수집하지 않습니다. 개인정보 문의는 hello@youmeclub.com으로 보내주세요.')+'</p>';
 };
 termsBody=function(){
  return '<p>'+L('Membership terms · December 13, 2026.','이용 조건 · 2026년 12월 13일.')+'</p><h2>'+L('AI companionship for adults','성인을 위한 AI 교류')+'</h2><p>'+
   L('YouMeClub is for adults aged 18 and over. All companions are fictional adult AI characters. The service provides non-explicit friendship and romance, not human matchmaking, therapy, professional advice, or emergency support.','YouMeClub은 만 18세 이상을 대상으로 합니다. 모든 상대는 가상의 성인 AI 캐릭터입니다. 노골적이지 않은 우정과 연애 대화를 제공하며 사람 사이의 매칭·치료·전문 조언·응급 지원은 제공하지 않습니다.')+'</p><h2>'+L('Accounts and phone demo','회원 계정과 전화 데모')+'</h2><p>'+
   L('A free profile requires a valid email, email confirmation, and agreement to these terms. You are responsible for keeping your password private. The phone demo lasts up to three minutes and requires age confirmation and recording/transcription consent during the call. Carrier charges may apply. Creating a profile does not purchase minutes or activate paid service.','무료 프로필에는 유효한 이메일과 이메일 인증, 이용 조건 동의가 필요합니다. 비밀번호를 안전하게 관리해주세요. 전화 데모는 최대 3분이며 통화 중 연령 확인과 녹음·전사 동의가 필요합니다. 통신사 요금이 발생할 수 있습니다. 프로필 생성은 통화 시간 구매나 유료 서비스 개통이 아닙니다.')+'</p><h2>'+L('Paid membership terms','유료 멤버십 조건')+'</h2><p>'+
   L('Card payments are not open. Planned prices are $18 for 30 minutes, $49 for 100 minutes, and $89 for 200 minutes per membership month. Six months prepaid saves 5%; one year prepaid saves 10%. Minutes refresh each membership month and do not roll over. No automatic renewal. Applicable taxes must be shown before purchase.','카드 결제는 아직 열리지 않았습니다. 멤버십은 이용월마다 30분 $18, 100분 $49, 200분 $89입니다. 6개월 선납 5%, 1년 선납 10% 할인하며 시간은 매 이용월 지급하고 이월하지 않습니다. 자동 갱신은 없습니다. 적용 세금은 구매 전에 표시합니다.')+'</p><h2>'+L('Cancellation and refunds','해지와 환불')+'</h2><p>'+
   L('Ordinary cancellation keeps access through the current membership month. Refunds cover future full membership months that have not started, using the discounted amount actually paid. If you request within seven days and have used no paid benefit, a full refund applies. Duplicate charges, service not supplied, material failures, and mandatory legal rights are handled separately. Contact hello@youmeclub.com.','일반 해지 시 현재 이용월 말까지 이용하며 아직 시작하지 않은 향후 이용월을 실제 할인 결제액 기준으로 환불합니다. 결제 후 7일 이내 유료 혜택을 전혀 사용하지 않았다면 전액 환불합니다. 중복 청구·미제공·중대한 장애·법정 권리는 별도로 처리합니다. hello@youmeclub.com으로 문의해주세요.')+'</p>';
 };
 renderPage=function(r=route(),focus=true){
  if(['verify','forgot','reset'].includes(r.page)){
   $('#main').innerHTML=emailPage(r.page,r.query);document.title='Your account · YouMeClub';bindMemberForms();
   if(focus){window.scrollTo({top:0,behavior:'instant'});$('#main h1')?.focus({preventScroll:true});}
  }else baseRender(r,focus);
  const notice=$('#notice');
  if(notice)notice.innerHTML='<strong>AI PARTNERS & FRIENDS · 18+</strong> · '+L('Explore the voices. Try the phone demo. Card payments are closed.','목소리를 듣고 전화 데모를 체험하세요. 카드 결제는 아직 열리지 않았습니다.');
 };
 renderShell();renderPage(route(),false);
})();
