import React, { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getStoredAuthToken, reverseGeocodeLocation, searchPlaces } from '../services/api';
import { Coordinates, Place, PlaceSearchResult } from '../types';
import { appFonts, theme } from '../constants/theme';
import Button from './Button';
import Input from './Input';

type AddressSearchFieldProps = {
  label: string;
  placeholder: string;
  helperText?: string;
  value: Place | null;
  onSelect: (place: Place | null) => void;
  focusCoordinates?: Coordinates;
  allowCurrentLocation?: boolean;
};

export default function AddressSearchField({
  label,
  placeholder,
  helperText,
  value,
  onSelect,
  focusCoordinates,
  allowCurrentLocation = false,
}: AddressSearchFieldProps) {
  const [query, setQuery] = useState(value?.address ?? '');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setQuery(value?.address ?? '');
  }, [value?.address]);

  useEffect(() => {
    const trimmedQuery = query.trim();

    if (!trimmedQuery || trimmedQuery === value?.address) {
      setResults([]);
      return;
    }

    if (trimmedQuery.length < 3) {
      setResults([]);
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          setLoading(true);
          const token = await getStoredAuthToken();

          if (!token || !active) {
            return;
          }

          const matches = await searchPlaces(trimmedQuery, token, focusCoordinates);

          if (active) {
            setResults(matches);
            setFeedback(null);
          }
        } catch (error) {
          if (active) {
            setFeedback(
              error instanceof Error ? error.message : 'Address search is unavailable right now.'
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      })();
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [focusCoordinates, query, value?.address]);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    setFeedback(null);

    if (value && nextValue.trim() !== value.address) {
      onSelect(null);
    }
  }

  function handleSelect(place: PlaceSearchResult) {
    onSelect(place);
    setQuery(place.address);
    setResults([]);
    setFeedback('Address locked for routing.');
  }

  async function handleUseCurrentLocation() {
    try {
      setLoading(true);
      setFeedback(null);

      const permission = await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        throw new Error('Location permission is required to use your current position.');
      }

      const token = await getStoredAuthToken();

      if (!token) {
        throw new Error('Session expired. Please sign in again.');
      }

      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const place = await reverseGeocodeLocation(
        {
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
        },
        token
      );

      onSelect(place);
      setQuery(place.address);
      setResults([]);
      setFeedback('Current location selected.');
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : 'Current location could not be resolved.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <Input
        label={label}
        placeholder={placeholder}
        value={query}
        onChangeText={handleQueryChange}
        helperText={helperText}
        autoCapitalize="words"
      />

      {allowCurrentLocation ? (
        <Button
          title="Use Current Location"
          variant="secondary"
          onPress={handleUseCurrentLocation}
          disabled={loading}
          style={styles.currentLocationButton}
        />
      ) : null}

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={styles.loadingText}>Searching addresses...</Text>
        </View>
      ) : null}

      {results.length > 0 ? (
        <View style={styles.resultsCard}>
          {results.map((result) => (
            <Pressable
              key={`${result.address}-${result.coordinates.latitude}-${result.coordinates.longitude}`}
              style={({ pressed }) => [styles.resultButton, pressed ? styles.resultPressed : null]}
              onPress={() => handleSelect(result)}
            >
              <Text style={styles.resultName}>{result.name}</Text>
              <Text style={styles.resultAddress}>{result.address}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {value ? (
        <View style={styles.selectedCard}>
          <Text style={styles.selectedTitle}>Selected for route planning</Text>
          <Text style={styles.selectedAddress}>{value.address}</Text>
        </View>
      ) : null}

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: theme.spacing.md,
  },
  currentLocationButton: {
    marginTop: -4,
    marginBottom: theme.spacing.sm,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: 4,
  },
  loadingText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  resultsCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
  },
  resultButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  resultPressed: {
    backgroundColor: '#F3F7FC',
  },
  resultName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  resultAddress: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  selectedCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: theme.spacing.md,
  },
  selectedTitle: {
    color: theme.colors.success,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  selectedAddress: {
    marginTop: 4,
    color: theme.colors.text,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  feedback: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
});
