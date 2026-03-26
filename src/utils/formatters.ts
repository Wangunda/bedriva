import {
  DriverVerificationStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  RideStatus,
  SupportReportSeverity,
} from '../types';

export function formatKes(amount: number) {
  return `KES ${amount.toLocaleString()}`;
}

export function formatDateTime(value?: string) {
  if (!value) {
    return 'Not available';
  }

  return new Date(value).toLocaleString();
}

export function formatDistance(distanceKm: number) {
  return `${distanceKm.toFixed(1)} km`;
}

export function formatYears(value: number) {
  return `${value} year${value === 1 ? '' : 's'}`;
}

export function formatDuration(minutes?: number | null) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return 'Not available';
  }

  if (minutes < 60) {
    return `${Math.max(Math.round(minutes), 1)} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = Math.round(minutes % 60);

  if (!remainingMinutes) {
    return `${hours} hr`;
  }

  return `${hours} hr ${remainingMinutes} min`;
}

export function formatRelativeTime(value?: string | null) {
  if (!value) {
    return 'Not available';
  }

  const target = new Date(value).getTime();
  const deltaMinutes = Math.round((target - Date.now()) / 60000);

  if (Number.isNaN(deltaMinutes)) {
    return 'Not available';
  }

  if (Math.abs(deltaMinutes) < 1) {
    return 'Now';
  }

  if (deltaMinutes > 0) {
    return `in ${formatDuration(deltaMinutes)}`;
  }

  return `${formatDuration(Math.abs(deltaMinutes))} ago`;
}

export function formatRideStatus(status: RideStatus) {
  switch (status) {
    case 'pending':
      return 'Awaiting driver response';
    case 'accepted':
      return 'Driver accepted';
    case 'arrived':
      return 'Driver arrived';
    case 'inProgress':
      return 'Trip in progress';
    case 'completed':
      return 'Completed';
    case 'rejected':
      return 'Rejected by driver';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function formatPaymentStatus(status: PaymentStatus) {
  switch (status) {
    case 'pending':
      return 'Awaiting payment';
    case 'initiated':
      return 'Prompt initiated';
    case 'verificationPending':
      return 'Awaiting verification';
    case 'confirmed':
      return 'Payment confirmed';
    case 'failed':
      return 'Payment failed';
    case 'cancelled':
      return 'Payment cancelled';
    default:
      return status;
  }
}

export function formatPaymentMethod(method: PaymentMethod) {
  switch (method) {
    case 'cash':
      return 'Cash';
    case 'mpesa':
      return 'M-Pesa';
    default:
      return method;
  }
}

export function formatPayoutStatus(status: PayoutStatus) {
  switch (status) {
    case 'pending':
      return 'Awaiting payout';
    case 'processing':
      return 'Payout processing';
    case 'paid':
      return 'Payout settled';
    case 'cancelled':
      return 'Payout cancelled';
    default:
      return status;
  }
}

export function formatDriverVerificationStatus(status: DriverVerificationStatus) {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'pendingReview':
      return 'Pending review';
    case 'documentsRequired':
      return 'Documents required';
    default:
      return status;
  }
}

export function formatRating(value: number, reviewCount?: number) {
  if (!reviewCount) {
    return 'New driver';
  }

  const rounded = value.toFixed(1);

  return `${rounded} / 5 (${reviewCount} review${reviewCount === 1 ? '' : 's'})`;
}

export function formatSupportSeverity(severity: SupportReportSeverity) {
  switch (severity) {
    case 'standard':
      return 'Standard';
    case 'urgent':
      return 'Urgent';
    case 'critical':
      return 'Critical';
    default:
      return severity;
  }
}
