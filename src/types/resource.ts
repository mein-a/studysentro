/** A learning material kept in My Library: a web link, a note, or a reference to a file. */
export interface Resource {
  id: string
  userId: string
  subjectId: string // which Subject it is filed under
  title: string
  description: string
  type: 'link' | 'note' | 'file'
  location: string // the URL, the note text, or the file name, depending on `type`
}
