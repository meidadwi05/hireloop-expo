import {Platform, Share} from 'react-native';

import {env} from '../../core/config/env';
import type {CandidateJobCard} from './jobs.types';

type WebNavigator = Navigator & {
  share?: (data: ShareData) => Promise<void>;
};

export function buildJobShareUrl(job: Pick<CandidateJobCard, 'shareCode' | 'source'>): string {
  if (!job.shareCode) {
    throw new Error('Tautan lowongan belum tersedia. Muat ulang halaman lalu coba kembali.');
  }

  const url = new URL(env.landingPageUrl);
  url.searchParams.set('job', job.shareCode);
  url.searchParams.set('source', job.source);
  return url.toString();
}

export async function shareCandidateJob(
  job: Pick<CandidateJobCard, 'company' | 'id' | 'shareCode' | 'source' | 'title'>,
): Promise<boolean> {
  let shareCode = job.shareCode;
  if (!shareCode) {
    const {jobsApi} = await import('./api/jobs.api');
    shareCode = (await jobsApi.detail(job.source, job.id)).shareCode;
  }
  const url = buildJobShareUrl({...job, shareCode});
  const text = `${job.title} di ${job.company}`;

  if (Platform.OS === 'web') {
    const webNavigator = globalThis.navigator as WebNavigator | undefined;
    try {
      if (webNavigator?.share) {
        await webNavigator.share({title: job.title, text, url});
        return true;
      }
      if (webNavigator?.clipboard) {
        await webNavigator.clipboard.writeText(url);
        return true;
      }
      throw new Error('Perangkat ini tidak mendukung fitur bagikan atau salin tautan.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      throw error;
    }
  }

  const result = await Share.share(
    Platform.OS === 'ios'
      ? {title: job.title, message: text, url}
      : {title: job.title, message: `${text}\n${url}`},
  );
  return result.action === Share.sharedAction;
}
