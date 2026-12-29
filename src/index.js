import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Theme from './styles/theme';
import { ThemeProvider } from '@material-ui/core/styles';
import './index.css';

createRoot(document.getElementById('root')).render(
  <ThemeProvider theme={Theme}>
    <React.StrictMode>
      <App />
    </React.StrictMode>
  </ThemeProvider>
);
