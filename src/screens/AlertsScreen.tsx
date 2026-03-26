import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import StatePanel from '../components/StatePanel';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import { formatDateTime } from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'Alerts'>;

function getStatusStyle(status: string) {
  if (status === 'failed') {
    return {
      backgroundColor: '#FFF4E5',
      color: theme.colors.warning,
    };
  }

  if (status === 'partial') {
    return {
      backgroundColor: '#FEF3C7',
      color: '#92400E',
    };
  }

  if (status === 'sent') {
    return {
      backgroundColor: '#DCFCE7',
      color: theme.colors.accent,
    };
  }

  if (status === 'skipped') {
    return {
      backgroundColor: '#E5E7EB',
      color: theme.colors.textMuted,
    };
  }

  return {
    backgroundColor: '#DCE7F9',
    color: theme.colors.primaryDark,
  };
}

function getAlertLabel(value: string | undefined, fallback: string) {
  return String(value || fallback).replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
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
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <Text style={styles.eyebrow}>Notification Ledger</Text>
          <Text style={styles.title}>Delivered notification alerts</Text>
          <Text style={styles.subtitle}>
            Request confirmations, payment notices, and account alerts are tracked here with
            real email, push, and SMS delivery status from the backend.
          </Text>
        </View>

        {relevantAlerts.length === 0 ? (
          <View style={styles.emptyCard}>
            <StatePanel
              title="No email alerts yet"
              description="Alerts will appear once you register, request a driver, or confirm a cash payment."
              actionLabel="Back to Dashboard"
              onAction={() => navigation.goBack()}
            />
          </View>
        ) : (
          relevantAlerts.map((alert, index) => {
            const alertKind = typeof alert.kind === 'string' ? alert.kind : 'account';
            const alertStatus = typeof alert.status === 'string' ? alert.status : 'queued';
            const emailStatus =
              typeof alert.emailStatus === 'string' ? alert.emailStatus : 'queued';
            const pushStatus =
              typeof alert.pushStatus === 'string' ? alert.pushStatus : 'skipped';
            const smsStatus = typeof alert.smsStatus === 'string' ? alert.smsStatus : 'skipped';
            const statusStyle = getStatusStyle(alertStatus);
            const subject =
              typeof alert.subject === 'string' && alert.subject.trim()
                ? alert.subject
                : 'Bedriva notification';
            const body =
              typeof alert.body === 'string' && alert.body.trim()
                ? alert.body
                : 'No notification details are available for this alert.';
            const createdAt =
              typeof alert.createdAt === 'string' ? formatDateTime(alert.createdAt) : 'Not available';

            return (
              <View key={alert.id || `alert-${index}`} style={styles.alertCard}>
                <View style={styles.alertHeader}>
                  <Text style={styles.kindBadge}>{getAlertLabel(alertKind, 'account')}</Text>
                  <Text
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: statusStyle.backgroundColor,
                        color: statusStyle.color,
                      },
                    ]}
                  >
                    {getAlertLabel(alertStatus, 'queued')}
                  </Text>
                </View>
                <Text style={styles.subject}>{subject}</Text>
                <Text style={styles.meta}>Email: {alert.to || 'Not provided'}</Text>
                <Text style={styles.meta}>Phone: {alert.phone || 'Not provided'}</Text>
                <Text style={styles.meta}>Created: {createdAt}</Text>
                <View style={styles.channelWrap}>
                  <View style={styles.channelRow}>
                    <Text style={styles.channelLabel}>Email</Text>
                    <Text style={styles.channelStatus}>{getAlertLabel(emailStatus, 'queued')}</Text>
                  </View>
                  {alert.emailSentAt ? (
                    <Text style={styles.channelMeta}>Sent: {formatDateTime(alert.emailSentAt)}</Text>
                  ) : null}
                  {alert.emailError ? <Text style={styles.channelError}>{alert.emailError}</Text> : null}
                </View>
                <View style={styles.channelWrap}>
                  <View style={styles.channelRow}>
                    <Text style={styles.channelLabel}>Push</Text>
                    <Text style={styles.channelStatus}>{getAlertLabel(pushStatus, 'skipped')}</Text>
                  </View>
                  {alert.pushSentAt ? (
                    <Text style={styles.channelMeta}>Sent: {formatDateTime(alert.pushSentAt)}</Text>
                  ) : null}
                  {alert.pushError ? <Text style={styles.channelError}>{alert.pushError}</Text> : null}
                </View>
                <View style={styles.channelWrap}>
                  <View style={styles.channelRow}>
                    <Text style={styles.channelLabel}>SMS</Text>
                    <Text style={styles.channelStatus}>{getAlertLabel(smsStatus, 'skipped')}</Text>
                  </View>
                  {alert.smsSentAt ? (
                    <Text style={styles.channelMeta}>Sent: {formatDateTime(alert.smsSentAt)}</Text>
                  ) : null}
                  {alert.smsError ? <Text style={styles.channelError}>{alert.smsError}</Text> : null}
                </View>
                <Text style={styles.body}>{body}</Text>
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
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  headerCard: {
    backgroundColor: theme.colors.backgroundStrong,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  eyebrow: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  alertCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  kindBadge: {
    color: theme.colors.primaryDark,
    backgroundColor: '#DCE7F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
  },
  statusBadge: {
    color: theme.colors.accent,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
  },
  subject: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  meta: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
  },
  body: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  channelWrap: {
    marginTop: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: '#F8FBFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
  },
  channelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  channelLabel: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  channelStatus: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  channelMeta: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  channelError: {
    marginTop: 6,
    color: theme.colors.warning,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  emptyCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
});
