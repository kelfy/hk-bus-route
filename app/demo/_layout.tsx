import { Slot } from 'expo-router';
import { DemoProvider } from '../../src/features/demo/state';
export default function DemoLayout() { return <DemoProvider><Slot /></DemoProvider>; }
