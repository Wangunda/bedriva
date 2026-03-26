import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import StatePanel from '../components/StatePanel';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import { formatDateTime } from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'Alerts'>;

type StatusStyle = { bg: string; color: string; icon: React.ComponentProps<typeof Ionicons>['name'] };

function getStatusStyle(status: string): StatusStyle {
  if (status === 'failed')  return { bg: '#FFF4E5', color: theme.colors.warning,  icon: 'close-circle' };
  if (status === 'partial') return { bg: '#FEF3C7', color: '#92400E',             icon: 'warning' };
  if (status === 'sent')    return { bg: '#DCFCE7', color: theme.colors.success,  icon: 'checkmark-circle' };
  if (status === 'skipped') return { bg: '#F1F5F9', color: theme.colors.textMuted, icon: 'remove-circle' };
  return                           { bg: '#EEF3FB', color: theme.colors.primary,  icon: 'time' };
}

function getKindColor(kind: string): string {
  if (kind === 'payment') return theme.colors.success;
  if (kind === 'request') return theme.colors.accent;
  return theme.colors.primary;
}

function getAlertLabel(value: string | undefined, fallback: string) {
  return String(value || fallback)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Compact delivery pill ─────────────────────────────────────────────────
function DeliveryPill({ channel, status }: { channel: string; status: string }) {
  const s = getStatusStyle(status);
  return (
    <View style={[styles.deliveryPill, { backgroundColor: s.bg }]}>
      <Ionicons name={s.icon} size={11} color={s.color} />
      <Text style={[styles.deliveryPillText, { color: s.color }]}>{channel}</Text>
    </View>
  );
}

export default function AlertsScreen({ navigation }: Props) {
  const { session, alerts } = useAppContext();

  const relevantAlerts = alerts
    .filter((alert) => alert?.recipientId === session?.userId)
    .sort((left, right) =>
      String(right?.createdAt || '').localeCompare(String(left?.createdAt || ''))
    );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Page header ─────────────────────────────────────────────── */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageEyebrow}>Notifications</Text>
          <Text style={styles.pageTitle}>Alerts</Text>
          <Text style={styles.pageSubtitle}>
            {relevantAlerts.length > 0
              ? `${relevantAlerts.length} notification${relevantAlerts.length !== 1 ? 's' : ''} logged`
              : 'No alerts yet'}
          </Text>
        </View>

        {/* ── Nav shortcuts ───────────────────────────────────────────── */}
        <View style={styles.shortcutRow}>
          <Pressable
            style={styles.shortcut}
            onPress={() => navigation.navigate('TripHistory')}
          >
            <Ionicons name="time-outline" size={15} color={theme.colors.primary} />
            <Text style={styles.shortcutText}>Activity</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.border} />
          </Pressable>
          <View style={styles.shortcutDivider} />
          <Pressable
            style={styles.shortcut}
            onPress={() => navigation.navigate('Profile')}
          >
            <Ionicons name="person-outline" size={15} color={theme.colors.primary} />
            <Text style={styles.shortcutText}>Profile</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.border} />
          </Pressable>
        </View>

        {/* ── Empty state ─────────────────────────────────────────────── */}
        {relevantAlerts.length === 0 ? (
          <View style={styles.emptyWrap}>
            <StatePanel
              title="No email alerts yet"
              description="Alerts will appear once you register, request a driver, or confirm a cash payment."
              actionLabel="Back to Dashboard"
              onAction={() => navigation.goBack()}
            />
          </View>
        ) : (
          relevantAlerts.map((alert, index) => {
            const alertKind    = typeof alert.kind        === 'string' ? alert.kind        : 'account';
            const alertStatus  = typeof alert.status      === 'string' ? alert.status      : 'queued';
            const emailStatus  = typeof alert.emailStatus === 'string' ? alert.emailStatus : 'queued';
            const pushStatus   = typeof alert.pushStatus  === 'string' ? alert.pushStatus  : 'skipped';
            const smsStatus    = typeof alert.smsStatus   === 'string' ? alert.smsStatus   : 'skipped';
            const overallStyle = getStatusStyle(alertStatus);
            const kindColor    = getKindColor(alertKind);

            const subject =
              typeof alert.subject === 'string' && alert.subject.trim()
                ? alert.subject
                : 'Bedriva notification';
            const body =
              typeof alert.body === 'string' && alert.body.trim()
                ? alert.body
                : 'No notification details available.';
            const createdAt =
              typeof alert.createdAt === 'string'
                ? formatDateTime(alert.createdAt)
                : 'Not available';

            return (
              <View key={alert.id || `alert-${index}`} style={styles.alertCard}>

                {/* ── Top row: kind badge + status badge ───────────── */}
                <View style={styles.alertTopRow}>
                  <View style={[styles.kindBadge, { backgroundColor: kindColor + '18' }]}>
                    <Text style={[styles.kindBadgeText, { color: kindColor }]}>
                      {getAlertLabel(alertKind, 'Account')}
                    </Text>
                  </View>
                  <View style={[styles.overallBadge, { backgroundColor: overallStyle.bg }]}>
                    <Ionicons name={overallStyle.icon} size={12} color={overallStyle.color} />
                    <Text style={[styles.overallBadgeText, { color: overallStyle.color }]}>
                      {getAlertLabel(alertStatus, 'Queued')}
                    </Text>
                  </View>
                </View>

                {/* ── Subject ──────────────────────────────────────── */}
                <Text style={styles.subject}>{subject}</Text>

                {/* ── Recipient + date ─────────────────────────────── */}
                <View style={styles.recipientRow}>
                  {alert.to ? (
                    <View style={styles.recipientItem}>
                      <Ionicons name="mail-outline" size={12} color={theme.colors.textMuted} />
                      <Text style={styles.recipientText} numberOfLines={1}>{alert.to}</Text>
                    </View>
                  ) : null}
                  <View style={styles.recipientItem}>
                    <Ionicons name="calendar-outline" size={12} color={theme.colors.textMuted} />
                    <Text style={styles.recipientText}>{createdAt}</Text>
                  </View>
                </View>

                {/* ── Delivery status pills ────────────────────────── */}
                <View style={styles.deliveryRow}>
                  <DeliveryPill channel="Email" status={emailStatus} />
                  <DeliveryPill channel="Push"  status={pushStatus} />
                  <DeliveryPill channel="SMS"   status={smsStatus} />
                </View>

                {/* ── Message body ─────────────────────────────────── */}
                <Text style={styles.bodyText}>{body}</Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: 100,
  },

  // ── Page header ──────────────────────────────────────────────────────────
  pageHeader: {
    marginBottom: theme.spacing.lg,
  },
  pageEyebrow: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  pageTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  pageSubtitle: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    marginTop: 4,
  },

  // ── Shortcut row ─────────────────────────────────────────────────────────
  shortcutRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.xl,
    overflow: 'hidden',
  },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
    gap: 6,
  },
  shortcutDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 10,
  },
  shortcutText: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '600',
  },

  // ── Empty ────────────────────────────────────────────────────────────────
  emptyWrap: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
  },

  // ── Alert card ───────────────────────────────────────────────────────────
  alertCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },

  // Top row badges
  alertTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  kindBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  kindBadgeText: {
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
  },
  overallBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  overallBadgeText: {
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
  },

  // Subject
  subject: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    lineHeight: 22,
  },

  // Recipient + date
  recipientRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  recipientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recipientText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },

  // Delivery pills row
  deliveryRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  deliveryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  deliveryPillText: {
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
  },

  // Body
  bodyText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 20,
  },
});
