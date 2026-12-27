/**
 * src/components/auth/GoogleSignInButton.jsx
 *
 * Loads Google Identity Services (GSI) when VITE_GOOGLE_CLIENT_ID is configured
 * and renders the official "Continue with Google" button.
 *
 * Security flow:
 *  1. Google authenticates the user and returns a signed ID Token (`response.credential`).
 *  2. We send ONLY that ID Token to our backend (`POST /api/auth/google`).
 *  3. Our backend verifies it with Google's public keys and issues HttpOnly JWT cookies.
 */
import React, { useEffect, useRef } from 'react';
import { Box, Button } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';

const GOOGLE_SCRIPT_ID = 'google-identity-services-script';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function GoogleSignInButton({ onCredential, onError, disabled = false }) {
  const buttonContainerRef = useRef(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initializeGoogleButton = () => {
      if (!window.google?.accounts?.id || !buttonContainerRef.current) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response?.credential) {
            onCredential(response.credential);
          } else {
            onError?.('Google Sign-In did not return a valid credential.');
          }
        },
      });

      buttonContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: 'continue_with',
        shape: 'rectangular',
      });
    };

    const existingScript = document.getElementById(GOOGLE_SCRIPT_ID);
    if (existingScript) {
      initializeGoogleButton();
      return;
    }

    const script = document.createElement('script');
    script.id = GOOGLE_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogleButton;
    script.onerror = () => {
      onError?.('Could not load Google Sign-In. Please check your internet connection.');
    };
    document.head.appendChild(script);
  }, [onCredential, onError]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <Button
        fullWidth
        variant="outlined"
        color="primary"
        startIcon={<GoogleIcon />}
        disabled={disabled}
        onClick={() =>
          onError?.(
            'Set VITE_GOOGLE_CLIENT_ID in frontend/.env and GOOGLE_CLIENT_ID in backend/.env to enable Google Sign-In.'
          )
        }
        sx={{ py: 1.15 }}
      >
        Continue with Google
      </Button>
    );
  }

  return (
    <Box
      ref={buttonContainerRef}
      sx={{
        display: 'flex',
        justifyContent: 'center',
        minHeight: 44,
        opacity: disabled ? 0.6 : 1,
        pointerEvents: disabled ? 'none' : 'auto',
      }}
    />
  );
}
