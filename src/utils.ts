
export class ArrayUtils {
	static unique<T extends any>(array: T[]): T[] {
		return array.filter((elem, index, self) => {
			return index === self.indexOf(elem);
		});
	};
}
