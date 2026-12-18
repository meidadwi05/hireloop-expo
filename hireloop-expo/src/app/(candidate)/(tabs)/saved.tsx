import React from 'react';
import {useFocusEffect} from 'expo-router';
import {useSavedJobs} from '../../../features/jobs/saved-jobs-provider';

import {SavedJobsScreen} from '../../../features/jobs/components/SavedJobsScreen';

export default function SavedJobsTabRoute() {
  const {refreshSaved} = useSavedJobs();
  useFocusEffect(React.useCallback(() => { void refreshSaved(); }, [refreshSaved]));
  return <SavedJobsScreen />;
}
