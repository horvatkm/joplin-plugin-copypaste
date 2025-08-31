import { ModelType } from "api/types"

export class BaseModel {
	public static TYPE_STATS = 0;
	public static TYPE_NOTE = ModelType.Note;
	public static TYPE_FOLDER = ModelType.Folder;
	public static TYPE_SETTING = ModelType.Setting;
	public static TYPE_RESOURCE = ModelType.Resource;
	public static TYPE_TAG = ModelType.Tag;
	public static TYPE_NOTE_TAG = ModelType.NoteTag;
	public static TYPE_SEARCH = ModelType.Search;
	public static TYPE_ALARM = ModelType.Alarm;
	public static TYPE_MASTER_KEY = ModelType.MasterKey;
	public static TYPE_ITEM_CHANGE = ModelType.ItemChange;
	public static TYPE_NOTE_RESOURCE = ModelType.NoteResource;
	public static TYPE_RESOURCE_LOCAL_STATE = ModelType.ResourceLocalState;
	public static TYPE_REVISION = ModelType.Revision;
	public static TYPE_MIGRATION = ModelType.Migration;
	public static TYPE_SMART_FILTER = ModelType.SmartFilter;
	public static TYPE_COMMAND = ModelType.Command;
}

export interface ExportOptions {
	sourceFolderIds?: string[];
	sourceNoteIds?: string[];
}

export interface ImportOptions {
	destinationFolderId?: string;
}

export class BaseEntity {
  'type_'?: BaseModel;

  'created_time'?: number;
  'encryption_applied'?: number;
  'encryption_cipher_text'?: string;
  'id'?: string | null;
  'is_shared'?: number;
  'title'?: string;
  'updated_time'?: number;
  'user_created_time'?: number;
  'user_data'?: string;
  'user_updated_time'?: number;

  static readonly dbFields = ["created_time","encryption_applied","encryption_cipher_text","id","is_shared",
	"title","updated_time","user_created_time","user_data","user_updated_time"]

  static readonly dbExpFields = ["id","title"]

  constructor(type: BaseModel, item) {
	this.type_ = type;
	this.created_time = item.created_time;
	this.encryption_applied = item.encryption_applied;
	this.encryption_cipher_text = item.encryption_cipher_text;
	this.id = item.id;
	this.is_shared = item.is_shared;
	this.title = item.title;
	this.updated_time = item.updated_time;
	this.user_created_time = item.user_created_time;
	this.user_data = item.user_data;
	this.user_updated_time = item.user_updated_time;
  }
}

export class FolderEntity extends BaseEntity {
  'deleted_time'?: number;
  'icon'?: string;
  'master_key_id'?: string;
  'parent_id'?: string;
  'share_id'?: string;

  static readonly dbFields: string[] = BaseEntity.dbFields.concat(['deleted_time', 'icon', 'master_key_id', 'parent_id', 'share_id']);

  static readonly dbExpFields: string[] = BaseEntity.dbExpFields.concat(['icon', 'parent_id']);

  constructor(item) {
	super(BaseModel.TYPE_FOLDER, item);
	this.deleted_time = item.deleted_time;
	this.icon = item.icon;
	this.master_key_id = item.master_key_id;
	this.parent_id = item.parent_id;
	this.share_id = item.share_id;
  }
}

export class NoteEntity extends BaseEntity{
  'altitude'?: number;
  'application_data'?: string;
  'author'?: string;
  'body'?: string;
  'conflict_original_id'?: string;
  'deleted_time'?: number;
  'is_conflict'?: number;
  'is_todo'?: number;
  'latitude'?: number;
  'longitude'?: number;
  'markup_language'?: number;
  'master_key_id'?: string;
  'order'?: number;
  'parent_id'?: string;
  'share_id'?: string;
  'source'?: string;
  'source_application'?: string;
  'source_url'?: string;
  'todo_completed'?: number;
  'todo_due'?: number;


  static readonly dbFields: string[] = BaseEntity.dbFields.concat(['altitude', 'application_data','author', 'body',
	'conflict_original_id', 'deleted_time','is_conflict','is_todo','latitude', 'longitude','markup_language',
	'master_key_id','order', 'parent_id','share_id','source','source_application','source_url','todo_completed','todo_due']);

  static readonly dbExpFields: string[] = BaseEntity.dbExpFields.concat(['altitude', 'body', 'is_todo','latitude', 'longitude',
	'order', 'parent_id', 'source','source_application','source_url','todo_completed','todo_due']);

  constructor(item) {
	super(BaseModel.TYPE_NOTE, item);
	this.altitude = item.altitude;
	this.application_data = item.application_data;
	this.author = item.author;
	this.body = item.body;
	this.conflict_original_id = item.conflict_original_id;
	this.is_conflict = item.is_conflict;
	this.is_todo = item.is_todo;
	this.latitude = item.latitude;
	this.longitude = item.longitude;
	this.markup_language = item.markup_language;
	this.master_key_id = item.master_key_id;
	this.order = item.order;
	this.parent_id = item.parent_id;
	this.share_id = item.share_id;
	this.source = item.source;
	this.source_application = item.source_application;
	this.source_url = item.source_url;
	this.todo_completed = item.todo_completed;
	this.todo_due = item.todo_due;
  }

}


export class ResourceEntity extends BaseEntity{
  'blob_updated_time'?: number;
  'encryption_blob_encrypted'?: number;
  'file_extension'?: string;
  'filename'?: string;
  'master_key_id'?: string;
  'mime'?: string;
  'ocr_details'?: string;
  'ocr_driver_id'?: number;
  'ocr_error'?: string;
  'ocr_status'?: number;
  'ocr_text'?: string;
  'share_id'?: string;
  'size'?: number;

  static readonly dbFields: string[] = BaseEntity.dbFields.concat(["blob_updated_time","encryption_blob_encrypted",
	"file_extension","filename","master_key_id","mime","ocr_details","ocr_driver_id",
	"ocr_error","ocr_status","ocr_text","share_id","size"]);

  static readonly dbExpFields: string[] = BaseEntity.dbExpFields.concat([
	"file_extension","filename","mime","size"]);

  constructor(item) {
		super(BaseModel.TYPE_RESOURCE, item);	
		this.blob_updated_time = item.blob_updated_time;
		this.encryption_blob_encrypted = item.encryption_blob_encrypted;
		this.file_extension = item.file_extension;
		this.filename = item.filename;
		this.master_key_id = item.master_key_id;
		this.mime = item.mime;
		this.ocr_details = item.ocr_details;
		this.ocr_driver_id = item.ocr_driver_id;
		this.ocr_error = item.ocr_error;
		this.ocr_status = item.ocr_status;
		this.ocr_text = item.ocr_text;
		this.share_id = item.share_id;
		this.size = item.size;
	}
}

export class TagEntity extends BaseEntity{
  'parent_id'?: string;

  static readonly dbFields: string[] = BaseEntity.dbFields.concat(["parent_id"]);
  
  constructor(item) {
		super(BaseModel.TYPE_TAG, item);
		this.parent_id = item.parent_id;
	}
}

export interface ImportExportResult {
	warnings: string[];
}


