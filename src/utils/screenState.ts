type ActionState = {
  disabled: boolean;
  notice: string | null;
};

type LoginActionStateInput = {
  loading: boolean;
  isInternetReachable: boolean | null;
  isBackendReachable: boolean | null;
  validationError?: string;
};

type RequestActionStateInput = {
  loading: boolean;
  previewLoading: boolean;
  isInternetReachable: boolean | null;
  isBackendReachable: boolean | null;
  validationError?: string;
};

export function getLoginActionState({
  loading,
  isInternetReachable,
  isBackendReachable,
  validationError,
}: LoginActionStateInput): ActionState {
  if (loading) {
    return {
      disabled: true,
      notice: 'Signing you in securely.',
    };
  }

  if (isInternetReachable === false || isBackendReachable === false) {
    return {
      disabled: true,
      notice: 'Connection unavailable. Reconnect before signing in.',
    };
  }

  if (validationError) {
    return {
      disabled: true,
      notice: validationError,
    };
  }

  return {
    disabled: false,
    notice: null,
  };
}

export function getRequestActionState({
  loading,
  previewLoading,
  isInternetReachable,
  isBackendReachable,
  validationError,
}: RequestActionStateInput): ActionState {
  if (loading) {
    return {
      disabled: true,
      notice: 'Submitting the driver request.',
    };
  }

  if (previewLoading) {
    return {
      disabled: true,
      notice: 'Refreshing route quote and ETA.',
    };
  }

  if (isInternetReachable === false || isBackendReachable === false) {
    return {
      disabled: true,
      notice: 'Connection unavailable. Reconnect before sending the trip request.',
    };
  }

  if (validationError) {
    return {
      disabled: true,
      notice: validationError,
    };
  }

  return {
    disabled: false,
    notice: null,
  };
}
