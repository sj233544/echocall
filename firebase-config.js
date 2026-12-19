// Replace each value with your Firebase project's web-app configuration.
export const firebaseConfig = {
  apiKey: "AIzaSyDazFTax2tf2HYMkNlPH_IRsknjbTXGGIs",
  authDomain: "echocall-5b542.firebaseapp.com",
  projectId: "echocall-5b542",
  appId: "1:101022940196:web:8a5509914666296c17acb1"
};

// For production reliability, add your TURN server here, with short-lived credentials.
// Never commit permanent TURN secrets to a public GitHub repository.
export const iceServers = [
  { urls: "stun:stun.l.google.com:19302" }
];
