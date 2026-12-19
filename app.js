import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import { getFirestore, doc, collection, addDoc, setDoc, getDoc, onSnapshot, updateDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import { firebaseConfig, iceServers } from './firebase-config.js';

const $ = id => document.getElementById(id);
const ui = {status:$('status'),message:$('message'),create:$('createBtn'),join:$('joinBtn'),copy:$('copyBtn'),mute:$('muteBtn'),leave:$('leaveBtn'),panel:$('invitePanel'),url:$('inviteUrl'),hint:$('roomHint'),timer:$('timer'),remote:$('remoteAudio')};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let roomRef, role, peer, localStream, remoteStream, unsubRoom, unsubCandidates, timerId, connectedAt, leaving = false, busy = false;
const params = new URLSearchParams(location.search);
const roomId = params.get('room');

function status(text){ui.status.textContent=text;}
function message(text=''){ui.message.textContent=text;}
function buttons(){
  ui.create.classList.toggle('hidden',!!roomRef);
  ui.join.classList.toggle('hidden',!roomRef||role!=='guest'||!!localStream);
  ui.copy.classList.toggle('hidden',!roomRef);
  ui.panel.classList.toggle('hidden',!roomRef);
  ui.mute.classList.toggle('hidden',!localStream);
  ui.leave.classList.toggle('hidden',!roomRef);
  ui.create.disabled=busy||!auth.currentUser;
  ui.join.disabled=busy||!auth.currentUser;
  ui.mute.disabled=busy;
}
function roomLink(id){const url=new URL(location.href);url.searchParams.set('room',id);return url.toString();}
function makeId(){return [...crypto.getRandomValues(new Uint8Array(20))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function startTimer(){if(timerId)return;connectedAt=Date.now();timerId=setInterval(()=>{const s=Math.floor((Date.now()-connectedAt)/1000);ui.timer.textContent=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;},1000);}
function stopTimer(){clearInterval(timerId);timerId=null;ui.timer.textContent='00:00';}
async function microphone(){if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone requires HTTPS or localhost.');return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});}
function setupPeer(){
  peer=new RTCPeerConnection({iceServers});
  remoteStream=new MediaStream();ui.remote.srcObject=remoteStream;
  peer.ontrack=e=>{for(const track of e.streams[0]?.getTracks()||[e.track])if(!remoteStream.getTracks().some(t=>t.id===track.id))remoteStream.addTrack(track);ui.remote.play().catch(()=>message('Tap the page to allow audio playback.'));};
  peer.onconnectionstatechange=()=>{if(!peer)return;const state=peer.connectionState;if(state==='connected'){status('Connected');message('Your call is live.');startTimer();}else if(state==='failed'){status('Connection failed');message('Could not connect. A TURN server may be needed.');}else if(state==='disconnected'){status('Reconnecting…');}else if(state==='closed'){status('Call ended');}};
  for(const track of localStream.getTracks())peer.addTrack(track,localStream);
}
function watchCandidates(other){
  unsubCandidates=onSnapshot(collection(roomRef,other),snap=>{
    for(const change of snap.docChanges())if(change.type==='added'&&peer&&peer.signalingState!=='closed'){
      const candidate=new RTCIceCandidate(change.doc.data());
      peer.addIceCandidate(candidate).catch(()=>{});
    }
  },err=>message(`Signaling error: ${err.message}`));
}
function sendCandidates(own){peer.onicecandidate=e=>{if(e.candidate)addDoc(collection(roomRef,own),e.candidate.toJSON()).catch(err=>message(`Network error: ${err.message}`));};}
function watchRoom(){unsubRoom=onSnapshot(roomRef,async snap=>{
  if(!snap.exists()){message('Room no longer exists.');return;}
  const data=snap.data();
  if(data.ended){status('Call ended');message('The other participant ended the call.');await cleanup(false);return;}
  if(role==='host'&&data.answer&&!peer?.currentRemoteDescription){try{await peer.setRemoteDescription(new RTCSessionDescription(data.answer));}catch(err){message(err.message);}}
  if(role==='host'&&!data.guestUid&&peer?.connectionState!=='connected')status('Waiting for guest');
},err=>message(`Room error: ${err.message}`));}
async function createRoom(){
  if(busy)return;busy=true;buttons();message('');
  try{
    localStream=await microphone();
    role='host';const id=makeId();roomRef=doc(db,'rooms',id);
    await setDoc(roomRef,{hostUid:auth.currentUser.uid,guestUid:null,createdAt:serverTimestamp(),ended:false});
    setupPeer();sendCandidates('hostCandidates');watchCandidates('guestCandidates');
    const offer=await peer.createOffer();await peer.setLocalDescription(offer);
    await updateDoc(roomRef,{offer:{type:offer.type,sdp:offer.sdp}});
    ui.url.value=roomLink(id);history.replaceState(null,'',roomLink(id));ui.hint.textContent='Share your invitation with one person.';
    watchRoom();status('Waiting for guest');buttons();
  }catch(err){message(`Could not create room: ${err.message}`);await cleanup(false);}
  finally{busy=false;buttons();}
}
async function openInvite(id){
  if(!/^[a-f0-9]{40}$/.test(id)){message('Invalid invitation link.');status('Invalid room');return;}
  roomRef=doc(db,'rooms',id);role='guest';
  try{const snap=await getDoc(roomRef);if(!snap.exists()||snap.data().ended)throw Error('This call room is unavailable.');if(snap.data().guestUid&&snap.data().guestUid!==auth.currentUser.uid)throw Error('This room already has two participants.');ui.url.value=roomLink(id);ui.hint.textContent='You have been invited to a voice call.';status('Invitation ready');buttons();}
  catch(err){message(err.message);roomRef=null;role=null;status('Unavailable');buttons();}
}
async function joinRoom(){
  if(busy||!roomRef)return;busy=true;buttons();message('');
  try{
    localStream=await microphone();
    const snap=await getDoc(roomRef);if(!snap.exists()||snap.data().ended)throw Error('Room is no longer available.');
    if(snap.data().guestUid&&snap.data().guestUid!==auth.currentUser.uid)throw Error('Room is full.');
    if(!snap.data().offer)throw Error('Host is not ready yet.');
    await updateDoc(roomRef,{guestUid:auth.currentUser.uid});
    setupPeer();sendCandidates('guestCandidates');watchCandidates('hostCandidates');watchRoom();
    await peer.setRemoteDescription(new RTCSessionDescription(snap.data().offer));
    const answer=await peer.createAnswer();await peer.setLocalDescription(answer);
    await updateDoc(roomRef,{answer:{type:answer.type,sdp:answer.sdp}});
    status('Connecting…');buttons();
  }catch(err){message(`Could not join: ${err.message}`);await cleanup(false);}
  finally{busy=false;buttons();}
}
async function cleanup(markEnded){
  if(leaving)return;leaving=true;
  try{if(markEnded&&roomRef&&auth.currentUser)await updateDoc(roomRef,{ended:true});}catch(err){console.warn('Could not signal hangup',err);}
  unsubRoom?.();unsubCandidates?.();unsubRoom=unsubCandidates=null;
  if(peer){peer.onicecandidate=null;peer.ontrack=null;peer.onconnectionstatechange=null;peer.close();peer=null;}
  localStream?.getTracks().forEach(t=>t.stop());localStream=null;remoteStream=null;ui.remote.srcObject=null;
  stopTimer();roomRef=null;role=null;history.replaceState(null,'',location.pathname);ui.hint.textContent='Start a room or open an invitation link.';status('Ready');buttons();leaving=false;
}
ui.create.addEventListener('click',createRoom);ui.join.addEventListener('click',joinRoom);
ui.copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(ui.url.value);message('Invitation link copied.');}catch{ui.url.select();message('Select and copy the invitation link above.');}});
ui.mute.addEventListener('click',()=>{const track=localStream?.getAudioTracks()[0];if(!track)return;track.enabled=!track.enabled;ui.mute.textContent=track.enabled?'Mute microphone':'Unmute microphone';ui.mute.setAttribute('aria-pressed',String(!track.enabled));});
ui.leave.addEventListener('click',async()=>{await cleanup(true);message('You left the call.');});
window.addEventListener('pagehide',()=>{localStream?.getTracks().forEach(t=>t.stop());});
(async()=>{try{await signInAnonymously(auth);status('Ready');buttons();if(roomId)await openInvite(roomId);}catch(err){status('Setup required');message(`Firebase sign-in failed: ${err.message}. Check your Firebase configuration and enable Anonymous Authentication.`);}})();
