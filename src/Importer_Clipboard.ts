import { BaseModel, FolderEntity, ImportExportResult, ImportOptions, NoteEntity, ResourceEntity, TagEntity } from './types';
import JSZip = require("jszip");
import { UUID } from 'uuidjs';

import { Folder, Note, NoteTag, Resource, Tag } from "./models";
import fs = require('fs');
import os = require('os');
import path = require('path');
import binarySearch = require('binary-search');
import ascii85 = require('ascii85');
import joplin from 'api';

class uuid  {
	static create(): string {
		return UUID.generate()/*uuidv4()*/.replace(/-/g, '');
	}
}

class util {
	public static pathToId(path: string): string {
		const p = path.split('/');
		const s = p[p.length - 1].split('.');
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
		let name: any = s[0];
		if (!name) return name;
		name = name.split('-');
		return name[name.length - 1];
	}

	public static linkedItemIds(body: string): string[] {
		if (!body || body.length <= 32) return [];

		const links = urlUtils.extractResourceUrls(body);
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
		const itemIds = links.map((l: any) => l.itemId);
		return this.unique(itemIds);
	}	

	static unique = function<T extends any>(array: T[]): T[] {
		return array.filter((elem, index, self) => {
			return index === self.indexOf(elem);
		});
	};	
}

class urlUtils {
	static resourceRegex = /^(joplin:\/\/|:\/)([0-9a-zA-Z]{32})(|#[^\s]*)(|\s".*?")$/;

	static isResourceUrl = (url: string) => {
		return !!url.match(this.resourceRegex);
	};

	static urlDecode(string: string) {
		return decodeURIComponent((`${string}`).replace(/\+/g, '%20'));
	}


	static parseResourceUrl = (url: string) => {
		if (!this.isResourceUrl(url)) return null;

		const match = url.match(this.resourceRegex);

		const itemId = match[2];
		let hash = match[3].trim();

		// In general we want the hash to be decoded so that non-alphabetical languages
		// appear as-is without being encoded with %.
		// Fixes https://github.com/laurent22/joplin/issues/1870
		if (hash) hash = this.urlDecode(hash.substr(1)); // Remove the first #

		return {
			itemId: itemId,
			hash: hash,
		};
	};


	static extractResourceUrls = (text: string) => {
		const markdownLinksRE = /\]\((.*?)\)/g;
		const output = [];
		let result = null;

		while ((result = markdownLinksRE.exec(text)) !== null) {
			const resourceUrlInfo = this.parseResourceUrl(result[1]);
			if (resourceUrlInfo) output.push(resourceUrlInfo);
		}

		const htmlRegexes = [
			/<img[\s\S]*?src=["']:\/([a-zA-Z0-9]{32})["'][\s\S]*?>/gi,
			/<a[\s\S]*?href=["']:\/([a-zA-Z0-9]{32})["'][\s\S]*?>/gi,
		];

		for (const htmlRegex of htmlRegexes) {
			while (true) {
				const m = htmlRegex.exec(text);
				if (!m) break;
				output.push({ itemId: m[1], hash: '' });
			}
		}

		return output;
	};	
}

export class ClipboardImporter
{
	protected options_: ImportOptions = {};

	constructor() {
	}

	public init(options: any) {
		this.options_ = options;
	}

	zip : JSZip
	
	public async exec(result: ImportExportResult): Promise<ImportExportResult> { 
		var impFolders = 0, impNotes = 0, impTags = 0, impResources = 0;
		let progressFid = '';
		
		try {
			//const buffer = fs.readFileSync("t:/out.zip");
			const clipboardText = await joplin.clipboard.readText()
			const zipBuffer = ascii85.decode(clipboardText);
			if (zipBuffer == false) {
				return;
			}
			this.zip = await JSZip.loadAsync(zipBuffer)

			const entry = this.zip.file('data');
			const data = JSON.parse(await entry.async("string"))
			var totalItems = 0, currentItem = 0
			const keys = Object.keys(data)
			for(let i = 0;i<keys.length;i++) {
				totalItems += data[keys[i]].length
			}


			const prgFldItem = await Folder.create({title: `!Paste in progress(0/${totalItems})`})
			progressFid = prgFldItem.id;
			const updateProgress = async (cnt:number) => {
				await Folder.update(progressFid, {title: `!Paste in progress(${cnt}/${totalItems})`})
			}

			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
			const itemIdMap: any = {};
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Old code before rule was applied
			const createdResources: any = {};
			const noteTagsToCreate = [];
			const destinationFolderId = this.options_.destinationFolderId;

			const defaultFolderTitle = "Pasted"

			const replaceLinkedItemIds = async (noteBody: string) => {
				let output = noteBody;
				const itemIds = util.linkedItemIds(noteBody);

				for (let i = 0; i < itemIds.length; i++) {
					const id = itemIds[i];
					if (!itemIdMap[id]) itemIdMap[id] = uuid.create();
					output = output.replace(new RegExp(id, 'gi'), itemIdMap[id]);
				}

				return output;
			};

			const copyProps = function(obj:any, props: string[]) {
				const copy = {}
				for(let i = 0;i<props.length;i++) {
					const prop = props[i]
					if (obj[prop]) {
						copy[prop] = obj[prop]
					}
				}
				return copy;
			}

			const idFields = ['id', 'parent_id']
			{
				if (data[BaseModel.TYPE_FOLDER] != null) {
					const foldersJson = data[BaseModel.TYPE_FOLDER];
					const folderRestoredFields = FolderEntity.dbExpFields.filter(item => idFields.indexOf(item)<0)
					const folderEnts = []
					// recreate folders
					for (let i = 0; i < foldersJson.length; i++) {
						const folder = foldersJson[i];
						const folderEnt = await Folder.create(copyProps(folder, folderRestoredFields));
						folderEnts.push(folderEnt)
						itemIdMap[folder.id] = folderEnt.id;
					}
					// restore hierarchy
					for (let i = 0; i < folderEnts.length; i++) {
						const folder = foldersJson[i];
						const folderEnt = folderEnts[i];
						const parent_id = itemIdMap[folder.parent_id] ? itemIdMap[folder.parent_id] : destinationFolderId;
						await Folder.update(folderEnt.id, {parent_id: parent_id})
						impFolders++
						await updateProgress(currentItem++)
					}
				}
			}

			// restore resources
			{
				if (data[BaseModel.TYPE_RESOURCE] != null) {
					const resourcesJson = data[BaseModel.TYPE_RESOURCE];
					const tempdir = path.join(os.tmpdir(), uuid.create());
					fs.mkdirSync(tempdir);
					try {
						const zipfiles = []
						this.zip.folder("resources").forEach(async function (relativePath, file) {
							zipfiles.push([relativePath, file]);
						});

						for(let i = 0;i<zipfiles.length;i++) {
							const relativePath = zipfiles[i][0]
							const file = zipfiles[i][1]
							console.info("saving file " + relativePath + " " + file.name);
							try {
								const arraybuffer = await file.async("arraybuffer")
								console.log("bytes=" + arraybuffer.length);
								fs.writeFileSync(path.join(tempdir, relativePath), Buffer.from(arraybuffer));
								console.log("saved file OK");
							} catch (e) {
								console.log(e);
							}
						}
			
						// filename doesn't seem to get set during create, but we can update it
						//["title", "icon", "filename", "mime", "file_extension"]
						const resourceRestoredFields = ResourceEntity.dbExpFields.filter(item => idFields.indexOf(item)<0)
						for(let i = 0;i<resourcesJson.length;i++) {
							const resource = resourcesJson[i];
							const resPath = path.join(tempdir, Resource.resourceFilename(resource));
							console.info("creating resource " + resPath);
							const cprops = copyProps(resource, resourceRestoredFields);
							const resourceEnt = await Resource.create(cprops, resPath)
							itemIdMap[resource.id] = resourceEnt.id;
							// await Resource.update(resourceEnt.id, copyProps(resource, resourceRestoredFields));
							impResources++
							await updateProgress(currentItem++)
						}
					} finally {
						fs.rm(tempdir, { recursive: true, force: true }, () => {})
					}
				}
			}
			// restore tags
			{
				if (data[BaseModel.TYPE_TAG] != null) {
					const allTags = await Tag.allTags();
					const tagsByName = {}
					for(let i = 0;i<allTags.length;i++) {
						const tag = allTags[i]
						tagsByName[tag.title.trim()] = tag
					}
					new Map(allTags.map((tag) => [tag.title, tag]))
		
					const tagsJson = data[BaseModel.TYPE_TAG];
					//["title"]
					const tagRestoredFields = TagEntity.dbExpFields.filter(item => idFields.indexOf(item)<0)
					for(let i = 0;i<tagsJson.length;i++) {
						const tag = tagsJson[i];
						const tagTitle = tag.title.trim()
						if (tagsByName[tagTitle]) {
							itemIdMap[tag.id] = tagsByName[tagTitle].id
						} else {
							const tagEnt = await Tag.create(copyProps(tag,tagRestoredFields))
							itemIdMap[tag.id] = tagEnt.id
						}

						await updateProgress(currentItem++)
					}
				}
			}

			// restore notes
			{
				var notetagJson = [];
				{
					if (data[BaseModel.TYPE_NOTE_TAG] != null) {
						notetagJson = data[BaseModel.TYPE_NOTE_TAG]
						const compareFn = (a: any, b: any) => (a.noteId > b.noteId ? 1 : a.noteId < b.noteId ? -1 : 0);
						notetagJson.sort(compareFn)
					}
				}

				const cmpParentLo = (element: any, needle: string) => {
					return element.noteId >= needle ? 1 : -1;
				}
				const  cmpParentHi= (element: any, needle: string) => {
					return element.noteId > needle ? 1 : -1;
				}

				if (data[BaseModel.TYPE_NOTE] != null) {
					const notesJson = data[BaseModel.TYPE_NOTE];
					//["title", 'altitude', 'author', 'body', 'is_todo', 'latitude', 'longitude', 'markup_language', 'todo_completed', 'todo_due']
					const noteRestoredFields = NoteEntity.dbExpFields.filter(item => idFields.indexOf(item)<0)
					for(let i = 0;i<notesJson.length;i++) {
						const note = notesJson[i];
						const item = copyProps(note, noteRestoredFields);
						item['body'] = await replaceLinkedItemIds(note.body);
						item['parent_id'] = itemIdMap[note.parent_id] ? itemIdMap[note.parent_id] : destinationFolderId
						const noteEnt = await Note.create(item);
						impNotes++
						await updateProgress(currentItem++)

						const lo = -binarySearch(notetagJson, note.id, cmpParentLo) - 1
						const hi = -binarySearch(notetagJson, note.id, cmpParentHi) - 1
						for(let j = lo;j<hi;j++) {
							const tag_id = itemIdMap[notetagJson[j].tagId]
							NoteTag.create(noteEnt.id, tag_id)
							impTags++
							await updateProgress(currentItem++)
						}
					}
				}
			}
		} finally {
			const msg = `Pasted ${impFolders} folders, ${impNotes} notes, ${impResources} resources, ${impTags} tags`;
			joplin.views.dialogs.showToast({
				message: msg,
			});
			joplin.clipboard.writeText("");
			if (progressFid != '') {
				Folder.delete(progressFid, true);
			}
		}

		return result;		
	}


	
}
