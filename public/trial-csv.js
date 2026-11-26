// Both the study upload and the participant's CSV download use this column order.
export const trialColumns = [
  'Participant_ID', 'Trial_Num', 'Condition', 'Delay_ms', 'Distractor_Load',
  'Target_Words', 'Target_Cells', 'Recalled_Words', 'Recalled_Cells',
  'Binding_Acc', 'Spatial_Acc', 'Item_Acc', 'Recall_RT_ms', 'Distractor_Acc', 'Distractor_RT_ms'
];

function wordAndCellLists(mapping) {
  const pairs = mapping.split(' | ').map(pair => pair.split('='));
  return [
    pairs.map(([, word]) => word).join(' | '),
    pairs.map(([cell]) => cell).join(' | ')
  ];
}

export function formatTrial(row) {
  const [targetWords, targetCells] = wordAndCellLists(row[8]);
  const [recalledWords, recalledCells] = wordAndCellLists(row[10]);
  const targetCount = row[23];
  const promptCount = row[16];
  const distractorTimes = JSON.parse(row[18])
    .filter(prompt => prompt.response !== '' && Number.isFinite(prompt.rt_ms))
    .map(prompt => prompt.rt_ms);
  const meanDistractorTime = distractorTimes.length
    ? Math.round(100 * distractorTimes.reduce((sum, time) => sum + time, 0) / distractorTimes.length) / 100
    : '';
  return [
    row[0], row[1], row[2], row[6], promptCount,
    targetWords, targetCells, recalledWords, recalledCells,
    row[13] / targetCount, row[12] / targetCount, row[11] / targetCount, row[15],
    promptCount ? row[17] / promptCount : '', meanDistractorTime
  ];
}
