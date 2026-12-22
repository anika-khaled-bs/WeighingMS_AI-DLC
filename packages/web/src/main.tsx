import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/station.css';
import { Station } from './Station.js';

const root = document.getElementById('root');
if (root === null) throw new Error('no #root element');

createRoot(root).render(
  <StrictMode>
    <Station />
  </StrictMode>,
);
