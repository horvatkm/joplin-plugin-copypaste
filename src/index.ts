import joplin from 'api';
import { MenuItemLocation } from 'api/types';
import { InteropSvc } from './InteropSvc';
import { ExportOptions, ImportOptions } from './types';

import fs = require('fs');

// import { ExportModuleOutputFormat, ExportOptions, FileSystemItem } from '@joplin/lib/services/interop/types';

joplin.plugins.register({
	onStart: async function() {
		// eslint-disable-next-line no-console
		// console.info('Hello world. Test plugin started!');


		await joplin.commands.register({
			name: 'copyNoteCommand',
			label: 'Copy note',
			execute: async (noteIds:string[]) => {
                try {
                  console.info("before note export");
				//   const noteDir = 't:/notes';
				//   fs.rmSync(noteDir, { recursive: true, force: true })
                //   await joplin.commands.execute('exportNotes', 
                //       noteIds,
                //       'raw', 
                //       noteDir
                //   );                
				  const exportOptions: ExportOptions = {
					  sourceFolderIds: [],
					  sourceNoteIds: noteIds.slice()
				  };
				  new InteropSvc().export(exportOptions)
                } catch (error) {
                  console.error(error);
                }                
                console.info("after note export");
			},
		});

		await joplin.commands.register({
			name: 'pasteNoteCommand',
			label: 'Paste note',
			execute: async (noteIds:string[]) => {
                try {
                  console.info("before notebook import");
				  if (noteIds.length>0) {
					const note = await joplin.data.get(["notes", noteIds[0]])
					const importOptions: ImportOptions = {
						destinationFolderId: note.parent_id
					};
					new InteropSvc().import(importOptions)
				  }
                } catch (error) {
                  console.error(error);
                }                
                console.info("after notebook import");			
			},
		});


		await joplin.commands.register({
			name: 'copyNotebookCommand',
			label: 'Copy notebook',
			execute: async (folderId:string) => {
                try {
                  console.info("before notebook export");
				//   const noteFile = 't:/notes.jex';
				//   fs.rmSync(noteFile, { force: true })
                //   await joplin.commands.execute('exportFolders', 
                //       [folderId],
                //       'jex', 
                //       noteFile
                //   );                
				  const exportOptions: ExportOptions = {
					  sourceFolderIds: [folderId]
				  };
				  new InteropSvc().export(exportOptions)
                } catch (error) {
                  console.error(error);
                }                
                console.info("after notebook export");
			},
		});

		await joplin.commands.register({
			name: 'pasteNoteOrNtbCommand',
			label: 'Paste note/notebook',
			execute: async (folderId:string) => {
                try {
                  console.info("before notebook import");
				  const importOptions: ImportOptions = {
					  destinationFolderId: folderId
				  };
				  new InteropSvc().import(importOptions)
                } catch (error) {
                  console.error(error);
                }                
                console.info("after notebook import");
			},
		});


		await joplin.views.menuItems.create('copyNoteContextMenuItem', 'copyNoteCommand', MenuItemLocation.NoteListContextMenu);
		await joplin.views.menuItems.create('pasteNoteContextMenuItem', 'pasteNoteCommand', MenuItemLocation.NoteListContextMenu);

		await joplin.views.menuItems.create('copyNotebookCommandMenuItem', 'copyNotebookCommand', MenuItemLocation.FolderContextMenu);
		await joplin.views.menuItems.create('pasteNoteOrNtbCommandMenuItem', 'pasteNoteOrNtbCommand', MenuItemLocation.FolderContextMenu);

	},
});
