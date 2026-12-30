-- `questions` is updated through a column list, so a new column is not editable
-- until it is on it. Without this, `save_question` (security invoker) is refused
-- on every edit of an existing question.
grant update (word_limit) on public.questions to authenticated;
