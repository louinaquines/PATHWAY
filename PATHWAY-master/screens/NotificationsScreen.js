import React, { useCallback, useEffect, useRef, useState } from 'react';
import { showStudentError } from '../services/studentSuccess';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import Modal from '../components/BackdropModal';
import { studentAlert as Alert } from '../services/studentAlert';
import { useFocusEffect } from '@react-navigation/native';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { COLORS, RADIUS, SHADOWS, SPACE, TYPE } from '../theme';
import { MotionTouchableOpacity } from '../components/Motion';
import StudentScreenSkeleton from '../components/StudentScreenSkeleton';
import RefreshableScrollView from '../components/RefreshableScrollView';
import { AlertCircleIcon, ArrowRightIcon, BellIcon, BuildingIcon, ChatBubbleIcon, CheckCircleIcon, ClockIcon, FileIcon, ChevronLeftIcon, CloseIcon, SearchIcon } from '../components/Icons';
import { postBackend } from '../services/backendApi';
import { loadSupportPage, openSupportNotice, requestSupport } from '../services/workplaceSupport';
import { watchStudentInbox } from '../services/studentInboxLive';
import { getStudentNotificationsEnabled } from '../services/studentPreferences';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text, AppTextInput as TextInput } from '../components/AppText';
import LoadMore from '../components/LoadMore';
import StudentSurface from '../components/StudentSurface';
import StudentGuidePose from '../components/StudentGuidePose';
import { mergeRecords, activityTime } from '../services/recordPagination';

const toDate = value => {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const formatDate = value => {
  const date = toDate(value);
  return date ? date.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';
};
const displayName = item => item.senderName || item.senderRole || item.fromName || 'PATHWAY Coordinator';

export default function NotificationsScreen({ navigation, route }) {
  const [items, setItems] = useState([]);
  const [supportNotices, setSupportNotices] = useState([]);
  const [supportPage, setSupportPage] = useState({ cursor: null, hasMore: false });
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportError, setSupportError] = useState('');
  const supportLock = useRef(false);
  const supportRequest = useRef(0);
  const supportOwner = useRef(auth.currentUser).current;
  const [announcement, setAnnouncement] = useState(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [conversations, setConversations] = useState([]);
  const [coordinator, setCoordinator] = useState(null);
  // Classmate messaging: who can be messaged, plus this student's block and mute lists.
  const [peers, setPeers] = useState({ classmates: [], enabled: false, sectionName: '', blockedIds: [], mutedIds: [] });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [idInput, setIdInput] = useState('');
  const [idBusy, setIdBusy] = useState(false);
  const [idError, setIdError] = useState('');
  const [chatMenu, setChatMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(route?.params?.initialTab || 'notifications');
  const [search, setSearch] = useState('');
  const [conversation, setConversation] = useState(null);
  const [supportReports, setSupportReports] = useState([]);
  useEffect(() => {
    let on = true;
    // Only reports the coordinator has replied to are shown in the chat, with their text.
    loadSupportPage('reports').then(async result => {
      const replied = (result?.records || []).filter(report => report.status === 'Following up' || report.status === 'Resolved').slice(0, 5);
      const detailed = await Promise.all(replied.map(report => requestSupport(`/student/workplace-support/${encodeURIComponent(report.id)}`, { method: 'GET' })
        .then(detail => ({ ...report, ...detail })).catch(() => report)));
      if (on) setSupportReports(detailed);
    }).catch(() => {});
    return () => { on = false; };
  }, []);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const chatScrollRef = useRef(null);
  const [noticePage, setNoticePage] = useState({ cursor: null, hasMore: false });
  const [unreadNotices, setUnreadNotices] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [olderBusy, setOlderBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const listRequest = useRef(0);
  const liveRefresh = useRef(null);
  const loadedNoticeCount = useRef(0);
  loadedNoticeCount.current = items.length;
  const activeChat = useRef(null);
  const noticeLock = useRef(false);
  const olderLock = useRef(false);
  const chatPosition = useRef({ height: 0, offset: 0, prepend: null, follow: true });
  const uid = auth.currentUser?.uid;
  const insets = useSafeAreaInsets();

  const loadSupportNotices = useCallback(async (cursor = null) => {
    if (supportLock.current || auth.currentUser !== supportOwner) return;
    supportLock.current = true;
    const request = ++supportRequest.current;
    setSupportBusy(true); setSupportError('');
    try {
      const page = await loadSupportPage('notices', cursor);
      if (request !== supportRequest.current || auth.currentUser !== supportOwner) return;
      setSupportNotices(previous => cursor ? mergeRecords(previous, page.records) : page.records);
      setSupportPage(page);
    } catch (error) { if (request === supportRequest.current && auth.currentUser === supportOwner) setSupportError(error.message); }
    finally { if (request === supportRequest.current) { supportLock.current = false; setSupportBusy(false); } }
  }, [supportOwner]);
  useFocusEffect(useCallback(() => {
    loadSupportNotices();
    return () => { supportRequest.current++; supportLock.current = false; };
  }, [loadSupportNotices]));

  useEffect(() => () => { activeChat.current = null; }, []);

  useEffect(() => {
    chatPosition.current = { height: 0, offset: 0, prepend: null, follow: true };
  }, [conversation?.id]);

  const latestMessage = conversation?.messages?.at(-1);
  useEffect(() => {
    if (!latestMessage || latestMessage.senderId !== uid || !chatPosition.current.follow) return undefined;
    // A short thread can keep the same content height; do not rely solely on
    // onContentSizeChange to bring a newly sent bubble into view.
    const frame = requestAnimationFrame(() => {
      if (!chatPosition.current.prepend) chatScrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [latestMessage?.id, uid]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', event => {
      setKeyboardVisible(true);
      chatPosition.current.follow = true;
      chatScrollRef.current?.scrollToEnd({ animated: true });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });
    return () => { show.remove(); hide.remove(); };
  }, []);

  const load = useCallback(async ({ silent = false } = {}) => {
    const request = ++listRequest.current;
    setListBusy(true);
    setListError('');
    try {
      if (!uid) return;
      const [notices, chats, isEnabled, assignment] = await Promise.all([
        postBackend('/student/inbox/notifications', { search }),
        postBackend('/student/inbox/conversations', { search }),
        getStudentNotificationsEnabled(uid),
        postBackend('/student/assigned-coordinator', {}),
      ]);
      postBackend('/student/classmates', {}).then(result => { if (request === listRequest.current) setPeers(result); }).catch(() => {});
      if (request !== listRequest.current) return;
      let noticeRecords = notices.records;
      let lastPage = notices;
      if (silent) {
        const seenCursors = new Set();
        while (lastPage.hasMore && noticeRecords.length < loadedNoticeCount.current && !seenCursors.has(lastPage.cursor)) {
          seenCursors.add(lastPage.cursor);
          lastPage = await postBackend('/student/inbox/notifications', { search, cursor: lastPage.cursor });
          if (request !== listRequest.current) return;
          noticeRecords = mergeRecords(noticeRecords, lastPage.records);
        }
      }
      setNotificationsEnabled(isEnabled);
      setItems(noticeRecords); setNoticePage(lastPage); setUnreadNotices(notices.unread);
      setConversations(chats.conversations); setUnreadChats(chats.unread);
      setCoordinator(assignment.coordinator || null);
    } catch (error) { if (request === listRequest.current) setListError(error.message || 'Could not load your inbox.'); }
    finally { if (request === listRequest.current) { setLoading(false); setListBusy(false); } }
  }, [uid, search]);

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(load, search ? 250 : 0);
    return () => { clearTimeout(timer); listRequest.current += 1; };
  }, [load]));
  const loadMoreNotices = async () => {
    if (noticeLock.current || listBusy || !noticePage.hasMore) return;
    noticeLock.current = true;
    const request = listRequest.current;
    setListBusy(true); setListError('');
    try {
      const page = await postBackend('/student/inbox/notifications', { search, cursor: noticePage.cursor });
      if (request !== listRequest.current) return;
      setItems(previous => mergeRecords(previous, page.records));
      setNoticePage(page); setUnreadNotices(page.unread);
    } catch (error) { if (request === listRequest.current) setListError(error.message); }
    finally { noticeLock.current = false; if (request === listRequest.current) setListBusy(false); }
  };
  useEffect(() => {
    const nextTab = route?.params?.initialTab;
    if (nextTab === 'messages' || nextTab === 'notifications') setTab(nextTab);
  }, [route?.params?.initialTab]);
  // Opened from a message notification: go straight to that person's conversation.
  const openedNotice = useRef(null);
  useEffect(() => {
    const from = route?.params?.openNoticeFrom;
    if (!from?.senderId || loading || openedNotice.current === from.at) return;
    openedNotice.current = from.at;
    openNotice({ type: from.type, senderId: from.senderId, senderName: from.senderName, read: true });
  }, [route?.params?.openNoticeFrom, loading]);
  // Opened from a workplace report: go straight into the coordinator conversation.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (!route?.params?.openCoordinatorChat || autoOpened.current || loading || conversation) return;
    const existing = conversations.find(item => coordinator && item.participantId === coordinator.id) || conversations[0];
    if (existing) { autoOpened.current = true; openConversation(existing); return; }
    if (coordinator) {
      autoOpened.current = true; activeChat.current = 'new';
      setConversation({ id: 'new', conversationId: [uid, coordinator.id].sort().join('__'), participantId: coordinator.id, name: coordinator.name, messages: [], cursor: null, hasMore: false });
    }
  }, [route?.params?.openCoordinatorChat, loading, conversations, coordinator, conversation]);
  useEffect(() => {
    const onBack = () => {
      if (!conversation) return false;
      // Opened straight into the coordinator chat: leave the screen instead of showing the inbox.
      if (route?.params?.openCoordinatorChat) { navigation.goBack(); return true; }
      activeChat.current = null;
      setConversation(null);
      return true;
    };
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => subscription.remove();
  }, [conversation]);

  const markRead = async item => {
    if (item.type === 'workplace_support') {
      try {
        if (auth.currentUser !== supportOwner) return;
        await openSupportNotice(item, { navigate: (name, params) => navigation.navigate(name, params) });
        if (auth.currentUser !== supportOwner) return;
        setSupportNotices(previous => previous.map(notice => notice.id === item.id ? { ...notice, read: true } : notice));
      } catch (error) { if (auth.currentUser === supportOwner) Alert.alert('Unable to open support update', error.message); }
      return;
    }
    if (item.type === 'announcement') { setAnnouncement(item); return; }
    await saveNotificationRead(item);
  };

  const saveNotificationRead = async item => {
    if (item.read) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), { read: true });
      setItems(prev => prev.map(current => current.id === item.id ? { ...current, read: true } : current));
      setUnreadNotices(value => Math.max(0, value - 1));
    } catch (error) { console.error('Mark read error:', error); }
  };

  const closeAnnouncement = () => {
    const opened = announcement;
    setAnnouncement(null);
    if (opened) saveNotificationRead(opened);
  };
  // If the coordinator deletes the announcement while it's open, close it.
  useEffect(() => { if (announcement && !items.some(item => item.id === announcement.id)) setAnnouncement(null); }, [items, announcement]);

  const markConversationRead = async conversationItem => {
    const result = await postBackend('/student/inbox/read', { conversationId: conversationItem.legacy ? conversationItem.id : conversationItem.conversationId, legacy: !!conversationItem.legacy });
    if (conversationItem.unread) setUnreadChats(value => Math.max(0, value - 1));
    if (conversationItem.legacy) setUnreadNotices(value => Math.max(0, value - result.marked));
    setConversations(previous => previous.map(item => item.id === conversationItem.id ? { ...item, unread: false } : item));
  };

  const loadChat = async (item, { older = false, refresh = false } = {}) => {
    if (older && olderLock.current) return;
    if (older) { olderLock.current = true; setOlderBusy(true); }
    else if (!refresh) setChatBusy(true);
    setChatError('');
    const id = item.id;
    try {
      const scope = { conversationId: item.legacy ? item.id : item.conversationId, legacy: !!item.legacy };
      const page = await postBackend('/student/inbox/conversation', { ...scope, ...(older ? { cursor: item.cursor } : {}) });
      if (activeChat.current !== id) return;
      if (item.unread || page.records.some(record => record.recipientId === uid && !record.read)) {
        await markConversationRead(item);
        if (activeChat.current !== id) return;
        page.records = page.records.map(record => record.recipientId === uid ? { ...record, read: true } : record);
      }
      if (older) {
        chatPosition.current.prepend = { height: chatPosition.current.height, offset: chatPosition.current.offset };
        chatPosition.current.follow = false;
      }
      setConversation(previous => previous?.id !== id ? previous : {
        ...previous, unread: false,
        messages: (older || refresh ? mergeRecords(previous.messages, page.records) : page.records).map(record => ({ ...record, message: record.body || record.message || record.title || '' })).sort((a, b) => activityTime(a.createdAt) - activityTime(b.createdAt) || a.id.localeCompare(b.id)),
        ...(!refresh ? { cursor: page.cursor, hasMore: page.hasMore } : {}),
      });
    } catch (error) { if (activeChat.current === id) setChatError(error.message); }
    finally { if (older) olderLock.current = false; if (activeChat.current === id) { setOlderBusy(false); setChatBusy(false); } }
  };
  const openConversation = item => {
    activeChat.current = item.id;
    setDraft(''); setChatError('');
    setConversation({ ...item, messages: [], cursor: null, hasMore: false });
    loadChat(item);
  };
  liveRefresh.current = async () => {
    if (auth.currentUser?.uid !== uid) return;
    if (noticeLock.current || olderLock.current || listBusy || chatBusy) return false;
    await load({ silent: true });
    if (auth.currentUser?.uid !== uid) return;
    if (conversation && conversation.id !== 'new' && activeChat.current === conversation.id) {
      await loadChat(conversation, { refresh: true });
    }
  };
  useFocusEffect(useCallback(() => {
    if (!uid) return;
    return watchStudentInbox(uid, () => liveRefresh.current?.(), () => {
      if (auth.currentUser?.uid === uid) setListError('Live updates could not connect. Pull down to retry.');
    });
  }, [uid]));
  const sendMessage = async () => {
    const body = draft.trim();
    const sendingChat = conversation?.id;
    const recipientId = conversation?.participantId || coordinator?.id;
    if (!body || !recipientId || sending) return;
    setSending(true);
    try {
      const now = new Date().toISOString();
      const conversationId = conversation?.conversationId || [uid, recipientId].sort().join('__');
      const payload = {
        conversationId,
        participantIds: [uid, recipientId],
        studentId: uid,
        coordinatorId: recipientId,
        senderId: uid,
        senderRole: 'student',
        senderName: 'You',
        recipientId,
        recipientRole: conversation?.kind === 'student' ? 'student' : 'coordinator',
        recipientName: conversation?.name || coordinator?.name || 'OJT Coordinator',
        body,
        message: body,
        read: false,
        createdAt: now,
        type: 'direct_message',
      };
      const result = await postBackend('/messages', { recipientId, body });
      if (activeChat.current !== sendingChat) { load(); return; }
      const newMessage = { ...payload, conversationId: result.conversationId, id: result.messageId, createdAt: result.createdAt };
      activeChat.current = result.conversationId;
      chatPosition.current.prepend = null;
      chatPosition.current.follow = true;
      setConversation(previous => previous ? { ...previous, id: result.conversationId, conversationId: result.conversationId, legacy: false, messages: [...previous.messages, newMessage] } : previous);
      setDraft('');
      load();
    } catch (error) {
      console.error('Send message error:', error);
      showStudentError('Message not sent', error.message || 'Check your connection and try again.');
    } finally { setSending(false); }
  };

  const startClassmateChat = mate => {
    setPickerOpen(false); setIdInput(''); setIdError('');
    const existing = conversations.find(item => item.participantId === mate.id);
    if (existing) { openConversation({ ...existing, kind: 'student' }); return; }
    activeChat.current = 'new'; setDraft(''); setChatError('');
    setConversation({ id: 'new', kind: 'student', conversationId: [uid, mate.id].sort().join('__'), participantId: mate.id, name: mate.name, messages: [], cursor: null, hasMore: false });
  };
  const findClassmate = async () => {
    const value = idInput.trim();
    if (!value || idBusy) return;
    setIdBusy(true); setIdError('');
    try {
      const { classmate } = await postBackend('/student/classmates/lookup', { studentNumber: value });
      startClassmateChat(classmate);
    } catch (error) { setIdError(error.message || 'No classmate found with that ID number.'); }
    finally { setIdBusy(false); }
  };
  // A message notification opens that person's conversation.
  const openNotice = item => {
    const isChat = ['classmate_message', 'message'].includes(item.type) && item.senderId;
    if (!isChat) { markRead(item); return; }
    if (!item.read) markRead(item);
    setTab('messages');
    const existing = conversations.find(c => c.participantId === item.senderId);
    if (existing) { openConversation(existing); return; }
    const kind = item.type === 'classmate_message' ? 'student' : 'coordinator';
    activeChat.current = 'new'; setDraft(''); setChatError('');
    const conversationId = [uid, item.senderId].sort().join('__');
    const fresh = { id: conversationId, kind, conversationId, participantId: item.senderId, name: item.senderName || (kind === 'student' ? 'Classmate' : 'OJT Coordinator'), messages: [], cursor: null, hasMore: false };
    openConversation(fresh);
  };
  const toggleMute = async () => {
    const id = conversation?.conversationId; if (!id) return;
    const muted = !peers.mutedIds.includes(id);
    setChatMenu(false);
    try {
      await postBackend('/student/mutes', { conversationId: id, muted });
      setPeers(previous => ({ ...previous, mutedIds: muted ? [...previous.mutedIds, id] : previous.mutedIds.filter(x => x !== id) }));
    } catch (error) { showStudentError('Could not update', error.message || 'Try again.'); }
  };
  const toggleBlock = () => {
    const other = conversation?.participantId; if (!other) return;
    const blocked = !peers.blockedIds.includes(other);
    setChatMenu(false);
    const run = async () => {
      try {
        await postBackend('/student/blocks', { studentId: other, blocked });
        setPeers(previous => ({ ...previous, blockedIds: blocked ? [...previous.blockedIds, other] : previous.blockedIds.filter(x => x !== other) }));
      } catch (error) { showStudentError('Could not update', error.message || 'Try again.'); }
    };
    if (!blocked) { run(); return; }
    Alert.alert(`Block ${conversation.name}?`, 'They won’t be able to message you, and you won’t be able to message them. You can unblock anytime.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Block', style: 'destructive', onPress: run }]);
  };
  const reportMessage = item => {
    if (conversation?.kind !== 'student' || item.senderId === uid || !item.id) return;
    Alert.alert('Report this message?', 'Your coordinator will see this message and who sent it. The sender won’t be told who reported it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Report', style: 'destructive', onPress: async () => {
        try { await postBackend(`/messages/${encodeURIComponent(item.id)}/report`, {}); Alert.alert('Reported', 'Thanks. Your coordinator will review it.'); }
        catch (error) { showStudentError('Could not report', error.message || 'Try again.'); }
      } },
    ]);
  };

  const filteredNotifications = notificationsEnabled
    ? [...items, ...(auth.currentUser === supportOwner ? supportNotices : [])].sort((a, b) => activityTime(b.createdAt) - activityTime(a.createdAt))
    : [];
  // Most recent conversation first.
  const filteredConversations = [...conversations].sort((a, b) => activityTime(b.messages?.at(-1)?.createdAt) - activityTime(a.messages?.at(-1)?.createdAt));
  const unreadNotificationCount = notificationsEnabled ? unreadNotices + supportNotices.filter(item => !item.read).length : 0;
  const unreadConversationCount = unreadChats;
  const listIsEmpty = tab === 'notifications'
    ? !notificationsEnabled || filteredNotifications.length === 0
    : filteredConversations.length === 0;

  if (loading) return <StudentScreenSkeleton variant="inbox" />;

  if (conversation) return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, SPACE.sm) }]}>
        <MotionTouchableOpacity onPress={() => { if (route?.params?.openCoordinatorChat) { navigation.goBack(); return; } activeChat.current = null; setConversation(null); }} style={styles.headerButton} accessibilityRole="button" accessibilityLabel={route?.params?.openCoordinatorChat ? 'Go back' : 'Back to inbox'}><ChevronLeftIcon size={21} color={COLORS.primaryDark} /></MotionTouchableOpacity>
        <View style={styles.headerIdentity}>
          <View style={styles.avatarSmall}><Text style={styles.avatarText}>{conversation.name.slice(0, 1).toUpperCase()}</Text></View>
          <View style={styles.headerIdentityCopy}>
            <Text style={styles.chatTitle} numberOfLines={1}>{conversation.name}</Text>
            <Text style={styles.headerSubtitle}>{conversation.kind === 'student' ? `Classmate${peers.sectionName ? ` · ${peers.sectionName}` : ''}${peers.mutedIds.includes(conversation.conversationId) ? ' · Muted' : ''}` : 'OJT coordinator'}</Text>
          </View>
        </View>
        {conversation.kind === 'student' && <MotionTouchableOpacity onPress={() => setChatMenu(true)} style={styles.headerButton} accessibilityRole="button" accessibilityLabel="Chat options">
          <View style={styles.dots}><View style={styles.dot} /><View style={styles.dot} /><View style={styles.dot} /></View>
        </MotionTouchableOpacity>}
      </View>
      <View style={styles.chatArea}>
        <RefreshableScrollView onRefresh={() => loadChat(conversation, { refresh: true })} skeletonVariant="inbox" ref={chatScrollRef} style={styles.chatViewport} contentContainerStyle={styles.chatScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={16} onScroll={event => { chatPosition.current.offset = event.nativeEvent.contentOffset.y; }} onContentSizeChange={(_, height) => {
          const position = chatPosition.current;
          if (position.prepend) {
            chatScrollRef.current?.scrollTo({ y: Math.max(0, position.prepend.offset + height - position.prepend.height), animated: false });
            position.prepend = null;
          } else if (position.follow) {
            chatScrollRef.current?.scrollToEnd({ animated: false });
            position.follow = false;
          }
          position.height = height;
        }} onLayout={() => { if (keyboardVisible && !chatPosition.current.prepend) chatScrollRef.current?.scrollToEnd({ animated: false }); }}>
          <LoadMore label="Load older messages" hasMore={conversation.hasMore} loading={olderBusy || chatBusy} error={chatError} onPress={() => loadChat(conversation, { older: !!conversation.cursor })} />
          {chatBusy && <Text style={styles.chatNote}>Loading conversation…</Text>}
          <Text style={styles.chatNote}>Messages</Text>
          {(() => {
            // The coordinator's first message after a replied report carries that report above it.
            const replyFor = new Map();
            const time = value => toDate(value)?.getTime() || 0;
            supportReports.forEach(report => {
              const reply = conversation.messages.filter(m => m.senderId !== uid && time(m.createdAt) >= time(report.createdAt))
                .sort((a, b) => time(a.createdAt) - time(b.createdAt))[0];
              if (reply && !replyFor.has(reply.id)) replyFor.set(reply.id, report);
            });
            conversation.replyFor = replyFor;
            return null;
          })()}
          {conversation.messages.map((item, index) => {
            const previous = conversation.messages[index - 1];
            const next = conversation.messages[index + 1];
            const mine = item.senderId === uid;
            const groupedAbove = previous && (previous.senderId || displayName(previous)) === (item.senderId || displayName(item));
            const groupedBelow = next && (next.senderId || displayName(next)) === (item.senderId || displayName(item));
            return (
              <View key={item.id} style={[styles.messageRow, mine ? styles.messageRowEnd : styles.messageRowStart, groupedBelow && { marginBottom: 4 }]}>
                {!mine && <View style={styles.avatarSlot}>{!groupedBelow && <View style={styles.messageAvatar}><Text style={styles.messageAvatarText}>{conversation.name.slice(0, 1).toUpperCase()}</Text></View>}</View>}
                <Pressable style={styles.messageContent} onLongPress={() => reportMessage(item)} delayLongPress={350} disabled={mine || conversation.kind !== 'student'}>
                  {!groupedAbove && <Text style={[styles.senderLabel, mine && styles.senderLabelEnd]}>{mine ? 'You' : conversation.name}</Text>}
                  <View accessible accessibilityRole="text" accessibilityLabel={`${mine ? 'You' : conversation.name}: ${item.message || item.title || 'No message content.'}`} style={[styles.bubble, mine ? styles.bubbleDefault : styles.bubbleSecondary, groupedAbove && styles.bubbleGroupedTop, groupedBelow && styles.bubbleGroupedBottom]}>
                    {conversation.replyFor?.has(item.id) && (() => { const report = conversation.replyFor.get(item.id); const urgent = report.immediateSafety || report.priority === 'high'; return <MotionTouchableOpacity accessibilityRole="button" accessibilityLabel="Open your workplace report" onPress={() => navigation.navigate('WorkplaceSupport', { reportId: report.id })} style={styles.reportQuote}>
                      <View style={styles.reportQuoteHead}><View style={[styles.reportQuoteDot, urgent && styles.reportQuoteDotUrgent]} /><Text style={styles.reportQuoteTitle} numberOfLines={1}>{urgent ? 'Your urgent workplace report' : 'Your workplace report'} · {formatDate(report.createdAt)}</Text></View>
                      {!!report.description && <Text style={styles.reportQuoteText} numberOfLines={2}>{report.description}</Text>}
                    </MotionTouchableOpacity>; })()}
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextLight]}>{item.message || item.title || 'No message content.'}</Text>
                    <View style={styles.bubbleMeta}><Text style={[styles.bubbleDate, mine && styles.bubbleDateLight]}>{formatDate(item.createdAt)}</Text>{item.read && <CheckCircleIcon size={12} color={mine ? '#BAE6FD' : COLORS.successDark} />}</View>
                  </View>
                </Pressable>
                {mine && <View style={styles.avatarSlot}>{!groupedBelow && <View style={[styles.messageAvatar, styles.messageAvatarMine]}><Text style={styles.messageAvatarText}>Y</Text></View>}</View>}
              </View>
            );
          })}
        </RefreshableScrollView>
        {conversation.kind === 'student' && peers.blockedIds.includes(conversation.participantId) ? <View style={[styles.composerDock, { paddingBottom: Math.max(12, insets.bottom) }]}>
          <Text style={styles.blockedNote}>You blocked {conversation.name}. Unblock them from the menu to send messages.</Text>
        </View> : conversation.kind === 'student' && !peers.enabled ? <View style={[styles.composerDock, { paddingBottom: Math.max(12, insets.bottom) }]}>
          <Text style={styles.blockedNote}>Classmate messaging is turned off. You can still read this conversation.</Text>
        </View> : <View style={[styles.composerDock, { paddingBottom: keyboardVisible ? 12 : Math.max(12, insets.bottom) }]}>
          <View style={styles.composer}>
            <TextInput value={draft} onChangeText={setDraft} placeholder="Write a message..." placeholderTextColor={COLORS.textMuted} style={styles.composerInput} multiline accessibilityLabel="Write a message" />
            <MotionTouchableOpacity style={[styles.sendButton, (!draft.trim() || sending) && styles.sendButtonDisabled]} onPress={sendMessage} disabled={!draft.trim() || sending} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={sending ? 'Sending message' : 'Send message'}><Text style={styles.sendButtonText}>{sending ? 'Sending' : 'Send'}</Text>{!sending && <ArrowRightIcon size={15} color="#FFFFFF" />}</MotionTouchableOpacity>
          </View>
        </View>}
      </View>
      <Modal visible={chatMenu} transparent animationType="fade" onRequestClose={() => setChatMenu(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setChatMenu(false)} accessibilityRole="button" accessibilityLabel="Close options">
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <Text style={styles.sheetTitle}>{conversation.name}</Text>
            <MotionTouchableOpacity style={styles.sheetRow} onPress={toggleMute} accessibilityRole="button">
              <Text style={styles.sheetText}>{peers.mutedIds.includes(conversation.conversationId) ? 'Unmute notifications' : 'Mute notifications'}</Text>
            </MotionTouchableOpacity>
            <MotionTouchableOpacity style={styles.sheetRow} onPress={toggleBlock} accessibilityRole="button">
              <Text style={[styles.sheetText, styles.sheetDanger]}>{peers.blockedIds.includes(conversation.participantId) ? 'Unblock' : 'Block'} {conversation.name}</Text>
            </MotionTouchableOpacity>
            <Text style={styles.sheetHint}>To report a message, press and hold it.</Text>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      <View style={[styles.inboxHeader, { paddingTop: insets.top + 12 }]}>
        <MotionTouchableOpacity onPress={() => navigation.goBack()} style={styles.inboxBack} accessibilityRole="button" accessibilityLabel="Go back"><ChevronLeftIcon size={22} color={COLORS.primaryDark} /></MotionTouchableOpacity>
        <View style={styles.inboxCaption}><BellIcon size={18} color={COLORS.primary} /><Text style={styles.inboxTitle} numberOfLines={1}>Inbox</Text></View>
        <View style={{ width: 40 }} />
      </View>
      <View style={styles.tabsWrap}>
        <View style={styles.tabs}>
          <MotionTouchableOpacity accessibilityRole="tab" accessibilityLabel={`Messages${unreadConversationCount ? `, ${unreadConversationCount} unread` : ''}`} accessibilityState={{ selected: tab === 'messages' }} style={[styles.tabButton, tab === 'messages' && styles.tabActive]} onPress={() => { setTab('messages'); setSearch(''); }}>
            <ChatBubbleIcon size={17} color={tab === 'messages' ? COLORS.primaryDark : COLORS.textMuted} />
            <Text style={[styles.tabText, tab === 'messages' && styles.tabTextActive]}>Messages</Text>
            {unreadConversationCount > 0 && <View style={styles.tabCount}><Text style={styles.tabCountText}>{unreadConversationCount > 9 ? '9+' : unreadConversationCount}</Text></View>}
          </MotionTouchableOpacity>
          <MotionTouchableOpacity accessibilityRole="tab" accessibilityLabel={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''}`} accessibilityState={{ selected: tab === 'notifications' }} style={[styles.tabButton, tab === 'notifications' && styles.tabActive]} onPress={() => { setTab('notifications'); setSearch(''); }}>
            <BellIcon size={17} color={tab === 'notifications' ? COLORS.primaryDark : COLORS.textMuted} />
            <Text style={[styles.tabText, tab === 'notifications' && styles.tabTextActive]}>Notifications</Text>
            {unreadNotificationCount > 0 && <View style={styles.tabCount}><Text style={styles.tabCountText}>{unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}</Text></View>}
          </MotionTouchableOpacity>
        </View>
      </View>
      <View style={styles.searchWrap}><View style={styles.searchField}><SearchIcon size={17} color={COLORS.textMuted} /><TextInput value={search} onChangeText={setSearch} placeholder={tab === 'messages' ? 'Search conversations' : 'Search notifications'} placeholderTextColor={COLORS.textMuted} style={styles.searchInput} accessibilityLabel={tab === 'messages' ? 'Search conversations' : 'Search notifications'} /></View></View>
      <RefreshableScrollView onRefresh={load} skeletonVariant="inbox" style={styles.listViewport} contentContainerStyle={[styles.scroll, listIsEmpty && styles.scrollEmpty]} showsVerticalScrollIndicator={false}>
        {tab === 'notifications' ? (!notificationsEnabled ? <EmptyState pose={2} icon="bell" title="Notifications are off" text="Coordinator updates are paused on this device. Turn them back on in Profile → Settings. Your messages remain available in the Messages tab." /> : filteredNotifications.length ? (() => {
          const dateOf = it => (typeof it.createdAt?.toDate === 'function' ? it.createdAt.toDate() : new Date(it.createdAt?.seconds ? it.createdAt.seconds * 1000 : it.createdAt || ''));
          const dayKey = d => (Number.isNaN(d.getTime()) ? 'Earlier' : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }));
          const now = new Date(), todayKey = dayKey(now), yesterdayKey = dayKey(new Date(now.getTime() - 864e5));
          const iconFor = t => {
            const x = (t || '').toLowerCase();
            if (/message|chat/.test(x)) return [ChatBubbleIcon, COLORS.primary, '#EAF2FF'];
            if (/return|revision|reject|declin/.test(x)) return [AlertCircleIcon, '#DC2626', '#FDECEC'];
            if (/approv|clear/.test(x)) return [CheckCircleIcon, '#0C8A5F', '#E6F7EF'];
            if (/workplace|company|placement/.test(x)) return [BuildingIcon, '#6D4AD1', '#F0EBFF'];
            if (/review|pending/.test(x)) return [ClockIcon, '#B45309', '#FFF4DB'];
            if (/document|requirement|logbook|journal/.test(x)) return [FileIcon, COLORS.primary, '#EAF2FF'];
            return [BellIcon, COLORS.primary, '#EAF2FF'];
          };
          const sections = [];
          filteredNotifications.forEach(item => {
            const d = dateOf(item), k = dayKey(d);
            const label = k === todayKey ? 'Today' : k === yesterdayKey ? 'Yesterday' : k;
            const sec = sections[sections.length - 1];
            if (sec && sec.label === label) sec.items.push({ item, d }); else sections.push({ label, items: [{ item, d }] });
          });
          const unreadItems = filteredNotifications.filter(i => !i.read);
          return <View>
            <View style={styles.nHead}>
              <Text style={styles.nHeadText}>{unreadItems.length ? `${unreadItems.length} unread` : 'All caught up'}</Text>
              {unreadItems.length > 0 && <Pressable onPress={() => unreadItems.forEach(markRead)} accessibilityRole="button" style={styles.nMarkAll}><Text style={styles.nMarkAllText}>Mark all read</Text></Pressable>}
            </View>
            {sections.map(sec => <View key={sec.label} style={{ marginBottom: 16 }}>
              <Text style={styles.nDay}>{sec.label}</Text>
              <View style={styles.nCard}>
                {sec.items.map(({ item, d }, idx) => {
                  const unread = !item.read;
                  const [Icon, color, bg] = iconFor(item.title);
                  const msg = item.message && item.message !== 'No additional details.' ? item.message : '';
                  const time = Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
                  return <MotionTouchableOpacity key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title || 'Notification'}${unread ? ', unread' : ''}. ${msg}`} style={[styles.nRow, idx > 0 && styles.nDivider, unread && styles.nRowUnread]} onPress={() => openNotice(item)} activeOpacity={0.85}>
                    <View style={[styles.nIcon, { backgroundColor: bg }]}><Icon size={18} color={color} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.nTop}>
                        <Text style={[styles.nTitle, !unread && styles.nTitleRead]} numberOfLines={1}>{item.title || 'Notification'}</Text>
                        <Text style={styles.nTime}>{time}</Text>
                      </View>
                      {msg ? <Text style={styles.nMsg} numberOfLines={2}>{msg}</Text> : null}
                    </View>
                    {unread && <View style={styles.nDot} />}
                  </MotionTouchableOpacity>;
                })}
              </View>
            </View>)}
          </View>;
        })() : <EmptyState pose={2} icon="bell" title={search ? 'No matching notifications' : 'No notifications'} text={search ? 'Try a different search.' : 'No coordinator updates yet.'} />) : (<View>
          {peers.enabled && <View style={styles.newChatBar}>
            <MotionTouchableOpacity style={styles.newChatButton} onPress={() => { setIdInput(''); setIdError(''); setPickerOpen(true); }} accessibilityRole="button" accessibilityLabel="New chat with a classmate">
              <Text style={styles.newChatButtonText}>+ New chat</Text>
            </MotionTouchableOpacity>
          </View>}
          {filteredConversations.length ? filteredConversations.map(item => {
          const latest = item.messages[item.messages.length - 1];
          const unread = item.unread;
          return <MotionTouchableOpacity key={item.id} accessibilityRole="button" accessibilityLabel={`Conversation with ${item.name}${unread ? ', unread' : ''}. ${latest.body || latest.message || latest.title || 'Open conversation'}`} style={[styles.conversationCard, unread && styles.unreadCard]} onPress={() => openConversation(item)} activeOpacity={0.88}><View style={styles.avatar}><Text style={styles.avatarText}>{item.name.slice(0, 1).toUpperCase()}</Text></View><View style={styles.rowBody}><View style={styles.rowTitleLine}><Text style={[styles.cardTitle, unread && styles.unreadTitle]} numberOfLines={1}>{item.name}{item.kind !== 'student' ? '  ·  Coordinator' : ''}</Text><Text style={styles.date}>{formatDate(latest.createdAt)}</Text></View><Text style={styles.message} numberOfLines={2}>{latest.body || latest.message || latest.title || 'Open conversation'}</Text></View>{unread && <View style={styles.unreadDot} />}</MotionTouchableOpacity>;
        }) : <View><EmptyState icon="chat" title={search ? 'No matching conversations' : 'No messages'} text={search ? 'Try a different search.' : 'Send a message to your coordinator.'} />{!search && coordinator && <MotionTouchableOpacity accessibilityRole="button" style={styles.startChatButton} onPress={() => { activeChat.current = 'new'; setConversation({ id: 'new', conversationId: [uid, coordinator.id].sort().join('__'), participantId: coordinator.id, name: coordinator.name, messages: [], cursor: null, hasMore: false }); }} activeOpacity={0.85}><ChatBubbleIcon size={17} color="#FFFFFF" /><Text style={styles.startChatText}>New message</Text></MotionTouchableOpacity>}</View>}</View>)}
        <LoadMore hasMore={tab === 'notifications' && noticePage.hasMore} loading={listBusy} error={listError} onPress={tab === 'notifications' && noticePage.cursor && !listError ? loadMoreNotices : load} />
        {tab === 'notifications' && notificationsEnabled && <LoadMore label="Load more support updates" hasMore={supportPage.hasMore} loading={supportBusy} error={supportError} onPress={() => loadSupportNotices(supportPage.cursor)} />}
      </RefreshableScrollView>
      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.sheetBackdrop}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setPickerOpen(false)} accessibilityRole="button" accessibilityLabel="Close" />
            <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.pickerHead}>
                <Text style={styles.sheetTitle}>New chat</Text>
                <MotionTouchableOpacity style={styles.headerButton} onPress={() => setPickerOpen(false)} accessibilityRole="button" accessibilityLabel="Close"><CloseIcon size={20} color={COLORS.primaryDark} /></MotionTouchableOpacity>
              </View>
              <Text style={styles.idLabel}>Classmate’s ID number</Text>
              <View style={[styles.searchField, styles.idField, !!idError && styles.idFieldError]}>
                <TextInput value={idInput} onChangeText={value => { setIdInput(value); setIdError(''); }} placeholder="Enter your classmate’s ID number" placeholderTextColor={COLORS.textMuted}
                  style={styles.pickerInput} autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={findClassmate} autoFocus accessibilityLabel="Classmate’s ID number" />
              </View>
              {idError ? <Text style={styles.idError}>{idError}</Text> : <Text style={styles.sheetHint}>Only classmates in {peers.sectionName || 'your section'} can be messaged.</Text>}
              <MotionTouchableOpacity style={[styles.newChatButton, styles.idSubmit, (!idInput.trim() || idBusy) && { opacity: 0.5 }]} disabled={!idInput.trim() || idBusy} onPress={findClassmate} accessibilityRole="button">
                <Text style={styles.newChatButtonText}>{idBusy ? 'Finding…' : 'Start chat'}</Text>
              </MotionTouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal visible={!!announcement} transparent animationType="fade" onRequestClose={closeAnnouncement}>
        <View style={[styles.announcementBackdrop, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={closeAnnouncement} accessibilityRole="button" accessibilityLabel="Close announcement" />
          <View style={styles.announcementPanel} accessibilityViewIsModal>
            <View style={styles.announcementHeader}>
              <View style={styles.rowBody}><Text style={styles.cardTitle}>Announcement</Text><Text style={styles.date}>{formatDate(announcement?.createdAt)}</Text></View>
              <MotionTouchableOpacity style={styles.headerButton} onPress={closeAnnouncement} accessibilityRole="button" accessibilityLabel="Close announcement"><CloseIcon size={21} color={COLORS.primaryDark} /></MotionTouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.announcementContent} showsVerticalScrollIndicator>
              <Text style={styles.announcementTitle}>{announcement?.title || 'Announcement'}</Text>
              <Text selectable style={styles.announcementMessage}>{announcement?.message || 'No additional details.'}</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function EmptyState({ icon, title, text, pose }) {
  return <View style={styles.emptyCard}><StudentGuidePose pose={pose} size={156} /><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptySub}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  nHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, paddingHorizontal: 2 },
  nHeadText: { fontSize: 13.5, fontWeight: '700', color: '#526174' },
  nMarkAll: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#EAF2FF' },
  nMarkAllText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  nDay: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: '#6B7A90', marginBottom: 8, marginLeft: 4, textTransform: 'uppercase' },
  nCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E6EEF9', overflow: 'hidden' },
  nRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  nRowUnread: { backgroundColor: '#F7FAFF' },
  nDivider: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  nIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  nTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nTitle: { flex: 1, fontSize: 14.5, fontWeight: '800', color: '#0A1631' },
  nTitleRead: { fontWeight: '600', color: '#334155' },
  nTime: { fontSize: 11.5, color: '#8A97AA' },
  nMsg: { fontSize: 13, lineHeight: 18, color: '#526174', marginTop: 2 },
  nDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  inboxHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.surface, paddingBottom: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight, flexShrink: 0 },
  inboxBack: { width: 40, height: 40, borderRadius: RADIUS.md, backgroundColor: COLORS.secondaryLight, alignItems: 'center', justifyContent: 'center' },
  inboxCaption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  inboxTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  inboxHeading: { position: 'absolute', left: 72, right: 72, alignItems: 'center', gap: 2 },
  inboxSubtitle: { color: COLORS.textMuted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  inboxGuide: { position: 'absolute', right: 0 },
  announcementBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  announcementPanel: { width: '100%', maxWidth: 600, maxHeight: '90%', backgroundColor: COLORS.surface, borderRadius: 22, overflow: 'hidden' },
  announcementHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  announcementContent: { padding: 20, gap: 16 },
  announcementTitle: { color: COLORS.textPrimary, fontSize: 21, lineHeight: 28, fontWeight: '700' },
  announcementMessage: { color: COLORS.textSecondary, fontSize: 15, lineHeight: 24 },
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { position: 'relative', backgroundColor: COLORS.surface, paddingBottom: SPACE.sm, paddingHorizontal: SPACE.md, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  headerButton: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.surfaceMuted, borderWidth: 1, borderColor: COLORS.borderLight, alignItems: 'center', justifyContent: 'center' },
  headerButtonPlaceholder: { width: 42, height: 42 },
  headerHeading: { position: 'absolute', left: 0, right: 0, height: 42, alignItems: 'center', justifyContent: 'center', gap: 1 },
  headerSubtitle: { color: COLORS.textMuted, fontSize: 11.5 },
  headerIdentity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  headerIdentityCopy: { flex: 1, minWidth: 0, gap: 1 },
  chatTitle: { color: COLORS.textPrimary, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  avatarSmall: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  title: { color: COLORS.textPrimary, fontSize: 24, lineHeight: 31, fontWeight: '600', letterSpacing: -0.3 },
  tabsWrap: { width: '100%', backgroundColor: COLORS.surface, paddingHorizontal: SPACE.md, paddingTop: 6, paddingBottom: SPACE.sm },
  tabs: { width: '100%', maxWidth: 760, alignSelf: 'center', backgroundColor: '#EAF0F8', borderWidth: 1, borderColor: '#DEE7F2', padding: 4, borderRadius: 17, flexDirection: 'row', gap: 4 },
  tabButton: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 44, paddingVertical: 8, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  tabActive: { backgroundColor: COLORS.surface, borderColor: '#D5E2F2' },
  tabText: { flexShrink: 1, textAlign: 'center', color: COLORS.textMuted, fontWeight: '600', fontSize: 12.5, lineHeight: 18 },
  tabTextActive: { color: COLORS.primaryDark, fontWeight: '700' },
  tabCount: { minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  tabCountText: { color: COLORS.primaryDark, fontSize: 9.5, fontWeight: '800' },
  searchWrap: { width: '100%', alignItems: 'center', backgroundColor: COLORS.surface, paddingHorizontal: SPACE.md, paddingBottom: SPACE.sm },
  searchField: { width: '100%', maxWidth: 760, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, borderRadius: 14, backgroundColor: COLORS.surfaceMuted, paddingHorizontal: SPACE.md, borderWidth: 1, borderColor: COLORS.borderLight },
  searchInput: { flex: 1, minWidth: 0, height: 44, color: COLORS.textPrimary, fontSize: TYPE.bodySmall, paddingVertical: 0 },
  listViewport: { flex: 1, width: '100%' },
  scroll: { width: '100%', maxWidth: 792, alignSelf: 'center', paddingHorizontal: SPACE.md, paddingVertical: SPACE.md, gap: 6 },
  scrollEmpty: { flexGrow: 1, justifyContent: 'center' },
  notificationCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: SPACE.md, borderWidth: 1, borderColor: COLORS.borderLight, flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm },
  notificationUnread: { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' },
  notificationIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.secondaryLight, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  conversationCard: { backgroundColor: COLORS.surface, borderRadius: 14, paddingHorizontal: SPACE.md, paddingVertical: SPACE.md, borderWidth: 1, borderColor: COLORS.borderLight, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  unreadCard: { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' },
  avatar: { width: 44, height: 44, borderRadius: 15, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.primaryDark, fontWeight: '700', fontSize: TYPE.bodySmall },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.xs },
  cardTitle: { color: COLORS.textPrimary, fontWeight: '600', fontSize: TYPE.bodySmall, flex: 1 },
  unreadTitle: { fontWeight: '700', color: COLORS.primaryDark },
  unreadDot: { display: 'none' },
  message: { color: COLORS.textSecondary, fontSize: TYPE.caption, lineHeight: 18, marginTop: SPACE.xxs },
  date: { color: COLORS.textMuted, fontSize: TYPE.micro, marginTop: SPACE.xxs, fontWeight: '500' },
  emptyCard: { width: '100%', maxWidth: 440, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.xl, paddingVertical: 30 },
  emptyIconCircle: { width: 58, height: 58, borderRadius: 18, backgroundColor: COLORS.secondarySubtle, borderWidth: 1, borderColor: COLORS.secondaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: SPACE.md },
  emptyTitle: { fontSize: TYPE.titleSmall, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  emptySub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACE.xs, lineHeight: 20, maxWidth: 320 },
  chatArea: { flex: 1, width: '100%', alignItems: 'center' },
  chatViewport: { flex: 1, width: '100%' },
  chatScroll: { width: '100%', maxWidth: 792, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 20 },
  chatNote: { color: COLORS.textMuted, textAlign: 'center', fontSize: TYPE.caption, marginBottom: SPACE.md },
  messageRow: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, gap: 6 },
  messageRowStart: { justifyContent: 'flex-start' },
  messageRowEnd: { justifyContent: 'flex-end' },
  avatarSlot: { width: 30, alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 },
  messageAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  messageAvatarMine: { backgroundColor: COLORS.primaryDark },
  messageAvatarText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  messageContent: { maxWidth: '84%', minWidth: 0, flexShrink: 1 },
  reportQuote: { marginBottom: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(15,23,42,0.08)', backgroundColor: 'rgba(15,23,42,0.04)', gap: 3 },
  reportQuoteHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reportQuoteDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#94A3B8' },
  reportQuoteDotUrgent: { backgroundColor: '#EF4444' },
  reportQuoteTitle: { flexShrink: 1, color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  reportQuoteText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18 },
  senderLabel: { color: COLORS.textMuted, fontSize: TYPE.micro, fontWeight: '600', marginHorizontal: SPACE.xs, marginBottom: SPACE.xxs },
  senderLabelEnd: { color: COLORS.secondaryDark, textAlign: 'right' },
  bubble: { maxWidth: '100%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1 },
  bubbleDefault: { backgroundColor: COLORS.primary, borderColor: COLORS.primary, borderBottomRightRadius: RADIUS.xs },
  bubbleSecondary: { backgroundColor: '#EEF1F5', borderColor: '#EEF1F5', borderBottomLeftRadius: RADIUS.xs },
  bubbleGroupedTop: { borderTopLeftRadius: RADIUS.sm, borderTopRightRadius: RADIUS.sm },
  bubbleGroupedBottom: { borderBottomLeftRadius: RADIUS.sm, borderBottomRightRadius: RADIUS.sm },
  bubbleText: { color: COLORS.textPrimary, fontSize: 14, lineHeight: 21 },
  bubbleTextLight: { color: '#FFFFFF' },
  bubbleMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: SPACE.xxs, marginTop: SPACE.xs },
  bubbleDate: { color: COLORS.textSecondary, fontSize: 10, lineHeight: 14 },
  bubbleDateLight: { color: '#FFFFFF' },
  composerDock: { width: '100%', borderTopWidth: 1, borderTopColor: COLORS.borderLight, backgroundColor: COLORS.surface, paddingHorizontal: SPACE.md, paddingTop: SPACE.sm, alignItems: 'center' },
  composer: { width: '100%', maxWidth: 760, flexDirection: 'row', alignItems: 'flex-end', gap: 8, backgroundColor: COLORS.surfaceMuted, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 6 },
  composerInput: { flex: 1, minHeight: 44, maxHeight: 112, color: COLORS.textPrimary, fontSize: 14, lineHeight: 21, paddingHorizontal: 8, paddingVertical: 10, textAlignVertical: 'top' },
  sendButton: { minWidth: 76, minHeight: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, flexDirection: 'row', gap: SPACE.xxs, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.sm },
  sendButtonDisabled: { opacity: 0.5 },
  sendButtonText: { color: '#FFFFFF', fontSize: TYPE.caption, fontWeight: '700' },
  startChatButton: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm, marginTop: SPACE.md },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.primaryDark },
  blockedNote: { textAlign: 'center', fontSize: 13, color: COLORS.textMuted, paddingVertical: 10, paddingHorizontal: 16 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.4)' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 18 },
  pickerSheet: { maxHeight: '85%' },
  pickerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  pickerInput: { flex: 1, fontSize: 14.5, color: COLORS.textPrimary, paddingVertical: 8 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  sheetRow: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  sheetText: { fontSize: 15, fontWeight: '600', color: COLORS.textPrimary },
  sheetDanger: { color: '#B42318' },
  sheetHint: { fontSize: 12.5, color: COLORS.textMuted, paddingTop: 12 },
  mateRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  newChatBar: { alignItems: 'flex-end', marginBottom: 12 },
  newChatButton: { minHeight: 40, paddingHorizontal: 16, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  newChatButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  idLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4, marginBottom: 6 },
  idField: { width: '100%' },
  idFieldError: { borderWidth: 1, borderColor: '#F3B4AE' },
  idError: { fontSize: 12.5, color: '#B42318', paddingTop: 8 },
  idSubmit: { marginTop: 16, minHeight: 48 },
  newChatRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 10, borderRadius: 14, backgroundColor: '#F3F7FE', borderWidth: 1, borderColor: '#DCE8FB' },
  newChatIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  newChatTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  newChatSub: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  startChatText: { color: '#FFFFFF', fontSize: TYPE.bodySmall, fontWeight: '700' },
});
