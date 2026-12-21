// Look of the public property page: colours, type and section headings
import React from 'react';
import { Box, Typography } from '@mui/material';

export const FONT_DISPLAY = '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
export const PAGE = '#F3F5F6';
export const TEXT = '#17212B';
export const MUTED = '#5A6573';
export const LINE = '#E2E6EA';
export const BRASS = '#C9A04F'; // the price and the listing label
export const GUTTER = { xs: 2, sm: 3, lg: 4 }; // the app theme turns container gutters off
export const NAV_HEIGHT = 52;

/** The brand colour mixed towards black (amount 0–1), for bands and gradients. */
export const shade = (hex, amount) => {
  const n = parseInt(String(hex || '#1F4E79').replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - amount)));
  return `rgb(${c.join(',')})`;
};

export const cardSx = { bgcolor: '#fff', border: `1px solid ${LINE}`, borderRadius: '12px' };

export const Section = ({ title, children, id }) => (
  <Box component="section" id={id} sx={{ mt: { xs: 5, md: 7 }, '&:first-of-type': { mt: 0 }, scrollMarginTop: NAV_HEIGHT + 16 }}>
    {title && (
      <Typography component="h2" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: { xs: 20, md: 23 }, letterSpacing: '-0.015em', color: TEXT, mb: 2 }}>
        {title}
      </Typography>
    )}
    {children}
  </Box>
);
