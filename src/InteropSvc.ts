import { ImportOptions, ExportOptions, FolderEntity, ImportExportResult, BaseModel, NoteEntity, ResourceEntity, TagEntity } from "./types";
import { ModelType } from "api/types"
import { ClipboardImporter } from "./Importer_Clipboard"
import { ClipboardExporter } from "./Exporter_Clipboard"
import { Folder, Note, Resource, Tag } from "./models"
import { ArrayUtils } from "./utils";
import joplin from "api";
import { sprintf } from 'sprintf-js';

export class InteropSvc {

	private normalizeItemForExport(_itemType: ModelType, item: any): any {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
		const override: any = {};
		if ('is_shared' in item) override.is_shared = 0;
		if ('share_id' in item) override.share_id = '';

		if (Object.keys(override).length) {
			return {
				...item,
				...override,
			};
		} else {
			return item;
		}
	}

public async import(options: ImportOptions): Promise<ImportExportResult> {
		Folder.clearCache() 
		let result: ImportExportResult = { warnings: [] };
		const importer = new ClipboardImporter();
		importer.init(options);
		result = await importer.exec(result);

		return result;
	}	

	public async export(options: ExportOptions): Promise<ImportExportResult> {
		try {
			Folder.clearCache() 

			let sourceFolderIds = options.sourceFolderIds ? options.sourceFolderIds : [];
			const sourceNoteIds = options.sourceNoteIds ? options.sourceNoteIds : [];
			const result: ImportExportResult = { warnings: [] };
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied

			const foldersToExport: any[] = [];
			const resourcesToExport: any[] = [];
			const notesToExport: any[] = [];
			const tagsToExport: any[] = [];
	
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
			const queueExportItem = (queue:any[], item: any) => {
				queue.push(item);
			};
	
			const exportedNoteIds = [];
			let resourceIds: string[] = [];
	
			// Recursively get all the folders that have valid parents
			const folderIds = await Folder.childrenIds('');
	
			let fullSourceFolderIds = sourceFolderIds.slice();
			for (let i = 0; i < sourceFolderIds.length; i++) {
				const id = sourceFolderIds[i];
				const childrenIds = await Folder.childrenIds(id);
				fullSourceFolderIds = fullSourceFolderIds.concat(childrenIds);
			}
			sourceFolderIds = fullSourceFolderIds;
	
			for (let folderIndex = 0; folderIndex < folderIds.length; folderIndex++) {
				const folderId = folderIds[folderIndex];
				if (sourceFolderIds.length && sourceFolderIds.indexOf(folderId) < 0) continue;
	
				if (!sourceNoteIds.length) {
					const folder = await Folder.load(folderId);
					queueExportItem(foldersToExport, folder);
				}
	
				const noteIds = await Folder.noteIds(folderId);
	
				for (let noteIndex = 0; noteIndex < noteIds.length; noteIndex++) {
					const noteId = noteIds[noteIndex];
					if (sourceNoteIds.length && sourceNoteIds.indexOf(noteId) < 0) continue;
					const note = await Note.load(noteId);
					queueExportItem(notesToExport, note);
					exportedNoteIds.push(noteId);
	
					const rids = await Note.linkedResourceIds(note.id);
					resourceIds = resourceIds.concat(rids);
				}
			}
	
			resourceIds = ArrayUtils.unique(resourceIds);
	
			for (let i = 0; i < resourceIds.length; i++) {
				try {
					const resource = await Resource.load(resourceIds[i])
					queueExportItem(resourcesToExport, resource);
				} catch (error) {
					console.error(error);
					result.warnings.push(error.message);
				}
			}
	
			const noteTags = []
			const exportedTagIds = await Note.allTags(exportedNoteIds, noteTags);
	
			for (let i = 0; i < exportedTagIds.length; i++) {
				queueExportItem(tagsToExport, await Tag.load(exportedTagIds[i]));
			}
	
			const exporter = new ClipboardExporter(options);
			// if (!(exporter instanceof InteropService_Exporter_Base)) {
			// 	throw new Error('Resolved exporter is not an exporter');
			// }
	
			exporter.init(options);
	
			//const typeOrder = [BaseModel.TYPE_FOLDER, BaseModel.TYPE_RESOURCE, BaseModel.TYPE_NOTE, BaseModel.TYPE_TAG, BaseModel.TYPE_NOTE_TAG];
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
			const context: any = {
				resourcePaths: {},
			};
	
			// Prepare to process each type before starting any
			// This will allow exporters to operate on the full context
			// for (let typeOrderIndex = 0; typeOrderIndex < typeOrder.length; typeOrderIndex++) {
			// 	const type = typeOrder[typeOrderIndex];
			//  	await exporter.prepareForProcessingItemType(type, itemsToExport);
			// }
	
			//let itemsProcessed = 0;
			// for (let typeOrderIndex = 0; typeOrderIndex < typeOrder.length; typeOrderIndex++) {
				// const type = typeOrder[typeOrderIndex];
	
				// for (let i = 0; i < itemsToExport.length; i++) {
				// 	const itemType = itemsToExport[i].type;
	
				// 	if (itemType !== type) continue;
					// const itemOrId = itemsToExport[i].itemOrId;
					// const rawItem = typeof itemOrId === 'object' ? itemOrId : await BaseItem.load(itemOrId, itemType);
			const allItems = [foldersToExport, resourcesToExport, notesToExport, tagsToExport]
			const data = {}
			for(let itemGrp = 0;itemGrp<allItems.length;itemGrp++) {
				const grp = allItems[itemGrp];
				for(let itemIdx = 0;itemIdx<grp.length;itemIdx++) {
					const rawItem = grp[itemIdx];
					// if (!rawItem) {
					// 	if (itemType === BaseModel.TYPE_RESOURCE) {
					// 		result.warnings.push(sprintf('A resource that does not exist is referenced in a note. The resource was skipped. Resource ID: %s', itemOrId));
					// 	} else {
					// 		result.warnings.push(sprintf('Cannot find item with type "%s" and ID %s. Item was skipped.', itemType, JSON.stringify(itemOrId)));
					// 	}
					// 	continue;
					// }
					const itemType = rawItem.type_;
					const item = this.normalizeItemForExport(itemType, rawItem);
	
					if (item.encryption_applied || item.encryption_blob_encrypted) {
						result.warnings.push(sprintf('This item is currently encrypted: %s "%s" (%s) and was not exported. You may wait for it to be decrypted and try again.', itemType, item.title ? item.title : item.id, item.id));
						continue;
					}
	
					try {
						if (itemType === BaseModel.TYPE_RESOURCE) {
							const resourcePath = await Resource.fullPath(item);
							context.resourcePaths[item.id] = resourcePath;
							exporter.updateContext(context);
							exporter.processResource(item, resourcePath);
						}
					} catch (error) {
						console.error(error);
						result.warnings.push(error.message);
					}
				}
				try {
					if (grp.length>0) {
						data[grp[0].type_] = grp
					}
				} catch (error) {
					console.error(error);
					result.warnings.push(error.message);
				}			
			}

			if (noteTags.length>0) {
				data[BaseModel.TYPE_NOTE_TAG] = noteTags
			}
	
			try {
				const stats = `folders:${foldersToExport.length}\nnotes:${notesToExport.length}\nresources:${resourcesToExport.length}\ntags:${tagsToExport.length}\nnoteTags:${noteTags.length}\n`
				exporter.processData(stats, data);
			} catch (error) {
				console.error(error);
				result.warnings.push(error.message);
			}		
	
			exporter.close();
	
			const msg = `Copied ${foldersToExport.length} folders, ${notesToExport.length} notes, ${resourcesToExport.length} resources, ${noteTags.length} tags`;
			joplin.views.dialogs.showToast({
				message: msg,
			});
			return result;
		} catch(e) {
			joplin.views.dialogs.showToast({
				message: "Failed to copy notes - " + e.toString(),
			});
			throw e;
		}
	}
}