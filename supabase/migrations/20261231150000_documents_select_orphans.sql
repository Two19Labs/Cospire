-- Deleting a document left its PDF in storage. Storage deletes only what the
-- caller can also see, and an admin could see a file only through its
-- `documents` row, which is gone by the time the file is removed. The removal
-- then matched nothing and still answered "done".
--
-- Additive: an active admin may see any object under their own organisation's
-- prefix, the same rule that already lets them write and delete it. Students
-- and mentors gain nothing.
create policy documents_objects_select_admin
on storage.objects
for select
to authenticated
using (
  bucket_id = 'documents'
  and (select private.can_write_document_object(name))
);
