import {useLocalSearchParams} from 'expo-router';
import React from 'react';

import {PersonalDataScreen} from '../../../features/profile/screens/PersonalDataScreen';

export default function PersonalDataRoute() {
  const {edit} = useLocalSearchParams<{edit?: string}>();
  return <PersonalDataScreen edit={edit === 'identity'} />;
}
