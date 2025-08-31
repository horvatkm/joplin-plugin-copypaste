import { ExportOptions, ResourceEntity } from "./types";
import { Resource } from "./models";

import fs = require('fs');
import JSZip = require("jszip");
import ascii85 = require('ascii85');
import joplin from "api";

export class ClipboardExporter
{
	zip : JSZip

	constructor(options: ExportOptions) {

	}

	init(options: ExportOptions) {
		this.zip = new JSZip();

	}

	updateContext(context: any) {
		console.log("updateContext : " + context);
	}
	processResource(item: ResourceEntity, resourcePath: any) {
		console.log('processResource item:' + item + ' resourcePath:' + resourcePath)
  		const data = fs.readFileSync(resourcePath);
		this.zip.file(`resources/${Resource.resourceFilename(item)}`, data)
	}

	processData(desc:any, data: any) {
		console.log('processData')
		this.zip.file(`desc`, desc)
		this.zip.file(`data`, JSON.stringify(data))
	}

	close() {
		this.zip.generateAsync({
			type: 'arraybuffer', // changed from blob to arrayBuffer
			compression: 'DEFLATE',
			compressionOptions: {
			level: 9
			}
		}).then(async arrayBuffer => {
			// fs.writeFileSync("t:/out.zip", Buffer.from(arrayBuffer));
			const zipEnc = ascii85.encode(Buffer.from(arrayBuffer));
			joplin.clipboard.writeText(zipEnc.toString())
		})
	}

}