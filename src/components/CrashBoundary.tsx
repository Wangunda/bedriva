import React, { ErrorInfo, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { recordError } from '../services/errorMonitoring';
import StatePanel from './StatePanel';
import { theme } from '../constants/theme';

type CrashBoundaryProps = {
  children: ReactNode;
};

type CrashBoundaryState = {
  hasError: boolean;
};

export default class CrashBoundary extends React.Component<
  CrashBoundaryProps,
  CrashBoundaryState
> {
  state: CrashBoundaryState = {
    hasError: false,
  };

  componentDidCatch(error: Error, info: ErrorInfo) {
    void recordError(error, {
      source: 'react-boundary',
      fatal: true,
      metadata: {
        componentStack: info.componentStack ?? null,
      },
    });

    this.setState({
      hasError: true,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <StatePanel
            variant="error"
            title="Bedriva hit an unexpected error"
            description="The crash was recorded locally. Try rendering the screen again or restart the app if the issue repeats."
            actionLabel="Try Again"
            onAction={() => {
              this.setState({
                hasError: false,
              });
            }}
          />
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.background,
  },
});
