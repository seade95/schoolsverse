ALTER TABLE assignments ADD COLUMN assignment_type TEXT NOT NULL DEFAULT 'written';
ALTER TABLE assignments ADD COLUMN allow_resubmission INTEGER NOT NULL DEFAULT 0;
ALTER TABLE assignments ADD COLUMN late_penalty_percent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE assignments ADD COLUMN visibility TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE assignment_submissions ADD COLUMN file_name TEXT;
ALTER TABLE exam_questions ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'easy';
ALTER TABLE exam_questions ADD COLUMN topic TEXT NOT NULL DEFAULT '';
ALTER TABLE exam_questions ADD COLUMN explanation TEXT NOT NULL DEFAULT '';
ALTER TABLE exam_questions ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
