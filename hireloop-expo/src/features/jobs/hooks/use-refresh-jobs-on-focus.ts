import {useQueryClient} from '@tanstack/react-query';
import {useFocusEffect} from 'expo-router';
import {useCallback} from 'react';

import {jobsKeys} from '../jobs.keys';

export function useRefreshJobsOnFocus(kind: 'list' | 'infinite') {
  const client = useQueryClient();
  useFocusEffect(useCallback(() => {
    void client.invalidateQueries({queryKey: [...jobsKeys.all, kind]}, {cancelRefetch: false});
  }, [client, kind]));
}
