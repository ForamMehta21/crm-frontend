// Properties this lead owns (seller), shown on the lead page
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, Divider, List, ListItemButton, ListItemText, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { propertyApi, STATUS_META } from '../../utils/properties';

const LeadProperties = ({ leadId }) => {
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);

  useEffect(() => {
    if (!leadId) return;
    propertyApi.list({ ownerLeadId: leadId, limit: 20 }).then((r) => setRows(r.data || [])).catch(() => setRows([]));
  }, [leadId]);

  if (rows === null) return null;
  return (
    <Box sx={{ mt: 5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="h6" color="primary">Properties</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={() => navigate(`/properties/new?ownerLeadId=${leadId}`)}>Add property</Button>
      </Box>
      <Divider sx={{ mb: 1 }} />
      {rows.length ? (
        <List dense disablePadding>
          {rows.map((p) => {
            const meta = STATUS_META[p.status] || { label: p.status };
            return (
              <ListItemButton key={p._id} onClick={() => navigate(`/properties/${p._id}`)} sx={{ borderRadius: 1 }}>
                <ListItemText
                  primary={`${p.code} · ${p.title}`}
                  secondary={[p.priceText, p.place].filter(Boolean).join(' · ') || null}
                />
                <Chip size="small" label={meta.label} color={meta.color || 'default'} variant={p.status === 'DRAFT' ? 'outlined' : 'filled'} />
              </ListItemButton>
            );
          })}
        </List>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
          No properties yet. If this lead wants to sell or rent out, add the property or send them the owner form from the property page.
        </Typography>
      )}
    </Box>
  );
};

export default LeadProperties;
