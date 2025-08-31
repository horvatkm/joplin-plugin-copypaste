import joplin from "api";
import { FolderEntity, NoteEntity, ResourceEntity, TagEntity } from "./types";
import { ModelType, Path } from "api/types";
import { ArrayUtils } from "./utils";

import mimeTypes = require("./mime-utils-types");
import binarySearch = require("binary-search");

const getAll = async (path: Path, query?: any) => {
	var items = []
	var page = 1;
	query = query || {}
	while(true) {
		if (page > 1) {
			query.page = page;
		}
		const data = await joplin.data.get(path, query)
		items = items.concat(data.items)
		if (!data.has_more) {
			break;
		}
		page++;
	}
	return items;
}

export class BaseItem {

    public static serialize(item: BaseItem) {
		return JSON.stringify(item);
	}

    public static unserialize(type: ModelType, content: string) {
        const item = JSON.parse(content);
        switch(type) {
            case ModelType.Folder: return new FolderEntity(item)
            case ModelType.Note: return new NoteEntity(item)
            case ModelType.Tag: return new TagEntity(item)
            case ModelType.Resource: return new ResourceEntity(item)
        }
        throw new Error('Cannot unserialize item type :' + type);
	}
}

class FolderStructure {
    id:String;
    parent_id:String
    title: String;
    constructor(item) {
        this.id = item.id
        this.parent_id = item.parent_id
        this.title = item.title
    }
}

export class Folder {
	static cachedFolders: FolderStructure[]

	static clearCache() {
		this.cachedFolders = null;
	}


	 static async allFolders() {
		if (this.cachedFolders == null) {
			const folderData = await getAll(['folders'], { fields: ['id', 'title', 'parent_id'] });
			this.cachedFolders = folderData.map((item) => new FolderStructure(item))
			const compareFn = (a: FolderStructure, b: FolderStructure) => (a.parent_id > b.parent_id ? 1 : a.parent_id < b.parent_id ? -1 : 0);
			this.cachedFolders.sort(compareFn)
		}
		return this.cachedFolders
	}

	static cmpParentLo(element: FolderStructure, needle: string) {
  		return element.parent_id >= needle ? 1 : -1;
	}
	static cmpParentHi(element: FolderStructure, needle: string) {
  		return element.parent_id > needle ? 1 : -1;
	}

	static async childrenIds(folderId: string) {
		const allFolders = (await this.allFolders())
		if (folderId === '') {
			return allFolders.map((x) => x.id)
		}
		var stack = [];
		var result = []
		stack.push(folderId);
		while(stack.length>0) {
			const id = stack.pop();
			const lo = -binarySearch(allFolders, id, this.cmpParentLo) - 1
			const hi = -binarySearch(allFolders, id, this.cmpParentHi) - 1
			const items = allFolders.slice(lo, hi)
			const ids = items.map((x) => x.id)
			stack = stack.concat(ids);
			result = result.concat(ids);
		}
		return result;
	}

	static conflictFolderId() {
		return 'c04f1c7c04f1c7c04f1c7c04f1c7c04f'
	}

	static trashFolderId() {
		return 'de1e7ede1e7ede1e7ede1e7ede1e7ede'
	}

	public static async load(id: string, fields = FolderEntity.dbExpFields): Promise<FolderEntity> {
		if (id === this.conflictFolderId() || id === this.trashFolderId()) 
			throw new Error('Cannot import into conflict or trash folder');
		const data = await joplin.data.get(["folders", id], { fields: fields })
		return new FolderEntity(data);
	}

	static async noteIds(parentId: string) {
		let output: string[] = [];
		const data = await getAll(["folders", parentId, "notes"])
		return data.map((x) => x.id);
	}

	public static async findUniqueItemTitle(title: string, parentId: string = null) {
		let counter = 1;
		let titleToTry = title;
		const allFolders = await this.allFolders();
		while (true) {
			let item = null;

			if (parentId !== null) {
				// item = await this.loadByFields({
				// 	title: titleToTry,
				// 	parent_id: parentId,
				// });
				item = allFolders.find((item) => {item.title == titleToTry && item.parent_id == parentId})
			} else {
				// item = await this.loadByField('title', titleToTry);
				item = allFolders.find((item) => {item.title == titleToTry})
			}

			if (!item) return titleToTry;
			titleToTry = `${title} (${counter})`;
			counter++;
			if (counter >= 100) titleToTry = `${title} (${new Date().getTime()})`;
			if (counter >= 1000) throw new Error('Cannot find unique title');
		}
	}	

	public static async create(body: any) {
		const saved = await joplin.data.post(['folders'], null, body)
		return new FolderEntity(saved);
	}

	public static async delete(folderId: string, permanent: boolean = false) {
		joplin.data.delete(['folders', folderId], {permanent: permanent ? '1' : '0'})
	}


	public static async update(id:string, body: any) {
		const saved = await joplin.data.put(['folders', id], null, body)
		return new FolderEntity(saved);
	}


}

export class Note {
	static async load(noteId: string, fields = NoteEntity.dbExpFields) {
		const data = await joplin.data.get(["notes", noteId], { fields: fields })
		return new NoteEntity(data);
	}
	static async linkedResourceIds(noteId: string) {
		const data = await getAll(["notes", noteId, "resources"])
		return data.map((x) => x.id);
	}

	static async allTags(exportedNoteIds:string[], noteTags: any[]) {
		let output: string[] = [];
		for (let i = 0; i < exportedNoteIds.length; i++) {
			const noteId = exportedNoteIds[i];
			const data = await getAll(["notes", noteId, "tags"])
			const tagIds = data.map((x) => x.id)
			output = output.concat(tagIds);
			tagIds.forEach(tagId => {
				const noteTag = {noteId: noteId, tagId: tagId};
				noteTags.push(noteTag);
			});
		}
		return ArrayUtils.unique(output);
	}

	public static async create(body: any) {
		const saved = await joplin.data.post(['notes'], null, body)
		return new NoteEntity(saved);
	}

}

export class Resource {

	static resourceDirPath: String

	static async fullPath(resource:any) {
		if (!this.resourceDirPath) {
			this.resourceDirPath = (await joplin.settings.globalValues(['resourceDir']))[0]
		}
		return `${this.resourceDirPath}/${this.resourceFilename(resource)}`;

	}

	static resourceFilename(resource: ResourceEntity) {
		let extension = resource.file_extension;
		if (!extension) extension = resource.mime ? this.toFileExtension(resource.mime) : '';
		extension = extension ? `.${extension}` : '';
		return resource.id + extension;
	}

	static toFileExtension(mimeType: string) {
		mimeType = mimeType.toLowerCase();
		for (let i = 0; i < mimeTypes.length; i++) {
			const t = mimeTypes[i];
			if (mimeType === t.t) {
				// Return the first file extension that is 3 characters long
				// If none exist return the first one in the list.
				for (let j = 0; j < t.e.length; j++) {
					if (t.e[j].length === 3) return t.e[j];
				}
				return t.e[0];
			}
		}
		return null;
	};

	static async load(resourceId:string, fields = ResourceEntity.dbExpFields) {
		const data = await joplin.data.get(["resources", resourceId], { fields: fields })
		return new ResourceEntity(data);
	}

	public static async create(body: any, filename:string) {
		const saved = await joplin.data.post(['resources'], null, body, [{path:filename}])
		return new FolderEntity(saved);
	}

	public static async update(id:string, body: any) {
		const saved = await joplin.data.put(['folders', id], null, body)
		return new FolderEntity(saved);
	}

}

export class Tag {
	public static async load(tagId:string, fields = TagEntity.dbExpFields) {
		const data = await joplin.data.get(["tags", tagId], { fields: fields })
		return new TagEntity(data);
	}
	public static async allTags() {
		const data = await getAll(["tags"])
		return data.map((x) => new TagEntity(x));
	}

	public static async create(body: any) {
		const saved = await joplin.data.post(['tags'], null, body)
		return new TagEntity(saved);
	}

}

export class NoteTag {
	public static create(note_id:string, tag_id: string) {
		joplin.data.post(['tags', tag_id, 'notes'], null, {id: note_id})		
	}

}