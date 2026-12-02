import { FirebaseAuthProvider } from './lib/firebase';
import { FirebaseAuthModal } from './components/FirebaseAuthModal';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FirebaseAuthProvider worldId="idle"><App /><FirebaseAuthModal /></FirebaseAuthProvider>
  </React.StrictMode>
);
