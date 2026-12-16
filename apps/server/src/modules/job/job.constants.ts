/** 任务队列名称，生产/消费两端共用 */
export const JOB_QUEUE = 'system-jobs';

/** 定时任务类型 */
export interface JobRunPayload {
  jobId: number;
}
