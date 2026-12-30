import { Router } from 'express';
import type { Response } from 'express';
import mongoose from 'mongoose';
import { answerInput } from '@resume/shared';
import type { RunAi } from './ai.ts';
import { checkWriteUp, writeUpTask } from './aiTasks.ts';
import { allow, currentUser } from './auth.ts';
import { copiesIdea } from './claims.ts';
import { HttpError, objectId } from './http.ts';
import { ProjectModel, QuestionModel } from './models.ts';
import { knownTerms, toQuestion } from './records.ts';

export function questionRoutes(runAi: RunAi, canSee: (res: Response, developerId: string) => void): Router {
  const router = Router();

  router.get('/developers/:id/questions', async (req, res) => {
    const developerId = objectId(req.params.id);
    canSee(res, developerId);
    res.json((await QuestionModel.find({ developerId }).sort({ createdAt: 1 }).lean()).map(toQuestion));
  });

  router.post('/questions/:id/answer', allow('developer'), async (req, res) => {
    const id = objectId(req.params.id);
    const answer = answerInput.parse(req.body);
    const question = await QuestionModel.findById(id).lean();
    if (!question) throw new HttpError(404, 'Not found');
    canSee(res, String(question.developerId));
    // "I'll build it" stays open, so the finished project can be added later.
    const open = { _id: id, reply: { $in: [null, 'will_build' as const] } };
    const already = () => new HttpError(409, 'This question has already been answered');
    if (question.reply === 'did_it' || question.reply === 'no') throw already();

    if (answer.reply !== 'did_it') {
      const updated = await QuestionModel.findOneAndUpdate(open, { $set: { reply: answer.reply } }, { returnDocument: 'after' }).lean();
      if (!updated) throw already();
      return void res.json(toQuestion(updated));
    }

    if (copiesIdea(answer.what, question.idea)) throw new HttpError(400, 'This repeats the example idea. Describe your own project in your own words.');
    const terms = [...(await knownTerms()), question.requirement];
    // The answer is still saved, as written, when AI is off or fails.
    const text = checkWriteUp(await runAi(writeUpTask(answer), currentUser(res).id).catch(() => null), answer, terms);
    const projectId = new mongoose.Types.ObjectId();
    const claimed = await QuestionModel.findOneAndUpdate(open, { $set: { reply: 'did_it', answer, projectId } }, { returnDocument: 'after' }).lean();
    if (!claimed) throw already();
    try {
      await ProjectModel.create({
        _id: projectId, developerId: question.developerId, name: answer.name, role: answer.role, technologies: answer.technologies, ...text,
        // Something built because of our suggestion is a demo, whatever the form says.
        kind: question.reply === 'will_build' ? 'demo' : answer.kind, status: 'draft',
      });
    } catch (err) {
      await QuestionModel.updateOne({ _id: id }, { $set: { reply: question.reply ?? null, answer: null, projectId: null } });
      throw err;
    }
    res.json(toQuestion(claimed));
  });
  return router;
}
