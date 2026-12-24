/**
 * @license77
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DevControlBar } from './components/DevControlBar';
import { AdminPortal } from './components/admin/AdminPortal';
import { StudentPortal } from './components/student/StudentPortal';
import { MockStoreProvider, useMockStore } from './mockStore';

const AppRouter: React.FC = () => {
  const { viewMode } = useMockStore();
  return (
    <>
      {viewMode === 'student' ? <StudentPortal /> : <AdminPortal />}
      <DevControlBar />
    </>
  );
};

export default function App() {
  return (
    <MockStoreProvider>
      <AppRouter />
    </MockStoreProvider>
  );
}
