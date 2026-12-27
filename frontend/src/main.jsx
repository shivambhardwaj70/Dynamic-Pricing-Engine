/**
 * src/main.jsx
 *
 * React application entry point.
 * - Mounts the React tree into the #root div in index.html
 * - Wraps the entire app in ThemeProvider, MotionProvider, and ToastProvider
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import App from './App';
import theme from './theme/index';
import { ToastProvider } from './components/common/ToastProvider';
import { MotionProvider } from './components/common/MotionContext';
import { AuthProvider } from './context/AuthContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <MotionProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MotionProvider>
    </ThemeProvider>
  </React.StrictMode>
);
