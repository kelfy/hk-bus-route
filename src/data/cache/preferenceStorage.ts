import Constants, { ExecutionEnvironment } from 'expo-constants';
import { JsonPreferenceStorage, type PreferenceStorage } from './preferences';
let connection: Promise<PreferenceStorage | null> | undefined;
export function getPreferenceStorage(): Promise<PreferenceStorage | null> {
  // Nitro/MMKV is absent from Expo Go. Never import its native module in that runtime.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return Promise.resolve(null);
  connection ??= import('react-native-mmkv').then(({ createMMKV }) => { const storage = createMMKV({ id: 'hk-transit-preferences-v1' }); return new JsonPreferenceStorage({ read: key => storage.getString(key), write: (key, value) => storage.set(key, value) }); }).catch(error => { connection = undefined; throw error; });
  return connection;
}
