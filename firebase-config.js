// Replace each value with your Firebase project's web-app configuration.
export const firebaseConfig = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME.firebaseapp.com",
  projectId: "REPLACE_ME",
  appId: "REPLACE_ME"
};

// For production reliability, add your TURN server here, with short-lived credentials.
// Never commit permanent TURN secrets to a public GitHub repository.
export const iceServers = [
  { urls: "stun:stun.l.google.com:19302" }
];
