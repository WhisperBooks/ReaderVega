// ReaderVega - epubunum's reader for Vega Fire TV.

import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The app's kept values: Amazon's AsyncStorage for Vega (package.json:
 * "@react-native-async-storage/async-storage" =
 * npm:@amazon-devices/react-native-async-storage__async-storage@~2.1.0 for
 * React Native 0.83). Zip 05: react-native-kepler's own AsyncStorage
 * ("Legacy ... on a deprecation path") lost the pairing at every restart.
 * Every key used goes through here.
 */
export const Storage = {
  /**
   * A kept value.
   * @param key its key.
   * @returns the value, or null when none is kept.
   */
  getItem(key: string): Promise<string | null> {
    return AsyncStorage.getItem(key);
  },

  /**
   * Keeps a value.
   * @param key its key.
   * @param value the value.
   */
  setItem(key: string, value: string): Promise<void> {
    return AsyncStorage.setItem(key, value);
  },
};
