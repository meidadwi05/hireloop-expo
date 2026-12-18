import React from 'react';
import {useRefreshJobsOnFocus} from '../../../features/jobs/hooks/use-refresh-jobs-on-focus';

import {JobsScreen} from '../../../features/jobs/components/JobsScreen';

export default function JobsRoute() {
  useRefreshJobsOnFocus('infinite');
  return <JobsScreen />;
}
