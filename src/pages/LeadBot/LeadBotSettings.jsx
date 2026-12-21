// WhatsApp Lead Bot settings (LEAD-QUALIFICATION-BOT-PLAN.md §2). Every bot setting is edited here,
// one tab at a time; each tab is saved on its own and checked by the server before it is stored.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Box, Button, Chip, CircularProgress, Paper, Tab, Tabs, Typography } from '@mui/material';
import Layout from '../../components/Layout';
import BusinessRequired from '../../components/BusinessRequired';
import { isAdminLike, isSuperAdmin } from '../../utils/roles';
import { deepCopy, errorText, leadBotApi } from '../../utils/leadBot';
import { SectionBar } from './tabs/common';
import GeneralTab from './tabs/GeneralTab';
import PickingTab from './tabs/PickingTab';
import TimingTab from './tabs/TimingTab';
import QuestionsTab from './tabs/QuestionsTab';
import ScoringTab from './tabs/ScoringTab';
import ActionsTab from './tabs/ActionsTab';
import MessagesTab from './tabs/MessagesTab';
import AiTab from './tabs/AiTab';
import PriceGuideTab from './tabs/PriceGuideTab';
import NotifyTab from './tabs/NotifyTab';
import ActivityTab from './tabs/ActivityTab';

// section = the API settings section saved by the tab (null: the tab saves itself)
const TABS = [
  { key: 'general', label: 'General', section: null, Component: GeneralTab },
  { key: 'picking', label: 'Lead picking', section: 'picking', Component: PickingTab },
  { key: 'timing', label: 'Schedule & timing', section: 'timing', Component: TimingTab },
  { key: 'flow', label: 'Questions', section: 'flow', Component: QuestionsTab },
  { key: 'scoring', label: 'Scoring', section: 'scoring', Component: ScoringTab },
  { key: 'actions', label: 'Statuses & actions', section: 'actions', Component: ActionsTab },
  { key: 'messages', label: 'Messages & templates', section: 'messages', Component: MessagesTab },
  { key: 'ai', label: 'AI', section: 'ai', Component: AiTab },
  { key: 'price', label: 'Price guide', section: null, Component: PriceGuideTab },
  { key: 'notify', label: 'Notifications', section: 'notify', Component: NotifyTab },
  { key: 'activity', label: 'Activity & reports', section: null, Component: ActivityTab },
];

const LeadBotSettings = () => {
  const { admin, activeTenantId } = useSelector((state) => state.auth);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [tab, setTab] = useState(0);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [saved, setSaved] = useState(false);

  // Super admin on "All businesses": the bot is set up per business, so ask which one
  const needsBusiness = isSuperAdmin(admin) && !activeTenantId;
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoadError(null);
    try {
      const fresh = await leadBotApi.settings();
      if (id === requestId.current) setData(fresh); // ignore an older, slower answer
    } catch (err) {
      if (id === requestId.current) setLoadError(errorText(err, 'Could not load the Lead Bot settings').join(' '));
    }
  }, []);

  useEffect(() => {
    setData(null);
    setDrafts({});
    setTab(0);
    if (!needsBusiness) load();
  }, [load, activeTenantId, needsBusiness]);

  // Settings returned by a save: keep the extra lists (areas, agents...) from the first load
  const merge = useCallback((fresh) => setData((d) => ({ ...d, ...fresh })), []);

  const current = TABS[tab];
  const section = current.section;
  const value = section ? drafts[section] ?? data?.[section] : null;
  const dirty = Boolean(section && drafts[section] && JSON.stringify(drafts[section]) !== JSON.stringify(data?.[section]));

  const setValue = useCallback((v) => {
    if (!section) return;
    setSaved(false);
    setDrafts((d) => ({ ...d, [section]: typeof v === 'function' ? v(d[section] ?? deepCopy(data[section])) : v }));
  }, [section, data]);

  const run = async (fn) => {
    setSaving(true);
    setErrors([]);
    setSaved(false);
    try {
      merge(await fn());
      setDrafts((d) => ({ ...d, [section]: undefined }));
      setSaved(true);
      if (section === 'picking') load(); // refresh the "leads that match" count
    } catch (err) {
      setErrors(errorText(err, 'Save failed'));
    }
    setSaving(false);
  };

  const onSave = () => run(() => leadBotApi.saveSection(section, value));
  const onReset = () => {
    if (window.confirm(`Reset "${current.label}" to the default settings? Your changes on this tab will be lost.`)) {
      run(() => leadBotApi.resetSection(section));
    }
  };

  const unsavedTabs = useMemo(
    () => new Set(Object.entries(drafts).filter(([k, v]) => v && JSON.stringify(v) !== JSON.stringify(data?.[k])).map(([k]) => k)),
    [drafts, data],
  );

  const changeTab = (_, i) => {
    setTab(i);
    setErrors([]);
    setSaved(false);
  };

  if (!isAdminLike(admin)) {
    return <Layout><Alert severity="error">Only admins can change the Lead Bot.</Alert></Layout>;
  }

  if (needsBusiness) {
    return (
      <Layout>
        <BusinessRequired title="Which business's Lead Bot?" text="The Lead Bot is set up separately for each business." />
      </Layout>
    );
  }

  return (
    <Layout>
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="h5" fontWeight={600}>WhatsApp Lead Bot</Typography>
        {data && (
          <>
            <Chip size="small" color={data.enabled ? 'success' : 'default'} label={data.enabled ? 'On' : 'Off'} />
            {data.general.testMode && <Chip size="small" color="info" label="Test mode" />}
            <Typography variant="body2" color="text.secondary">{data.business?.name}</Typography>
          </>
        )}
      </Box>

      {loadError && (
        <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>
          {loadError}
        </Alert>
      )}
      {!data && !loadError && <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>}

      {data && (
        <>
          <Paper variant="outlined" sx={{ mb: 2 }}>
            <Tabs value={tab} onChange={changeTab} variant="scrollable" scrollButtons="auto">
              {TABS.map((t) => (
                <Tab key={t.key} label={unsavedTabs.has(t.section) ? `${t.label} •` : t.label} />
              ))}
            </Tabs>
          </Paper>

          <current.Component
            data={data}
            value={value}
            onChange={setValue}
            merge={merge}
            reload={load}
            drafts={drafts}
          />

          {section && (
            <SectionBar
              dirty={dirty}
              saving={saving}
              onSave={onSave}
              onReset={onReset}
              onDiscard={() => { setDrafts((d) => ({ ...d, [section]: undefined })); setErrors([]); }}
              errors={errors}
              saved={saved}
            />
          )}
        </>
      )}
    </Layout>
  );
};

export default LeadBotSettings;
