'use strict';
// Headless production queue: runs the same autonomous pipeline as the "Generar" button, one job after another.
// Started by main.cjs when SHORTS_HEADLESS_JOBS points to a JSON file: {"channel"?,"defaults":{seconds,voice,model,style,channel,...},"jobs":[{topic,query,visualNotes,channel?,...}]}.
// Multicanal: "channel" (raíz, defaults o trabajo) elige el perfil de canal; voz, modelo y estilo ausentes salen de ese perfil (orchestrator → channels.withDefaults).
// Writes progress to <file>.log.jsonl and a summary to <file>.result.json. Never publishes (the pipeline ends in review_required).
const fs = require('node:fs/promises');

async function run({ file, orchestrator, quit }) {
  const log = async (entry) => { const line = JSON.stringify({ at: new Date().toISOString(), ...entry }); console.log(line); await fs.appendFile(file + '.log.jsonl', line + '\n'); };
  const results = [];
  try {
    const spec = JSON.parse((await fs.readFile(file, 'utf8')).replace(/^﻿/, ''));
    const jobs = Array.isArray(spec.jobs) ? spec.jobs : [];
    if (!jobs.length) throw Error('Sin trabajos en ' + file);
    for (const [i, job] of jobs.entries()) {
      const config = { ...(spec.channel ? { channel: spec.channel } : {}), ...(spec.defaults ?? {}), ...job };
      await log({ event: 'start', index: i + 1, total: jobs.length, topic: config.topic, channel: config.channel ?? null });
      const timer = setInterval(() => { const s = orchestrator.status?.(); if (s) log({ event: 'progress', index: i + 1, stage: s.stage ?? s.job?.stage, editorial: s.editorialScore ?? s.job?.editorialScore, visual: s.visualScore ?? s.job?.visualScore }).catch(() => {}); }, 60000);
      try {
        await orchestrator.start(config);
      } catch (e) {
        await log({ event: 'error', index: i + 1, topic: config.topic, message: String(e.message).slice(0, 500) });
      } finally { clearInterval(timer); }
      const s = orchestrator.status?.() ?? {}, j = s.job ?? s;
      const r = { index: i + 1, topic: config.topic, channel: j.config?.channel ?? config.channel ?? null, id: j.videoKey ?? null, result: j.result ?? 'unknown', editorial: j.editorialScore ?? null, visual: j.visualScore ?? null, stopReason: j.stopReason ?? null };
      results.push(r);
      await log({ event: 'done', ...r });
      await fs.writeFile(file + '.result.json', JSON.stringify(results, null, 2));
    }
  } catch (e) {
    await log({ event: 'fatal', message: String(e.message).slice(0, 500) });
  } finally {
    quit();
  }
}

module.exports = { run };
