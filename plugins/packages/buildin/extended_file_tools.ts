/* METADATA
{
    "api_version": "2.0.0",
    "name": "extended_file_tools",
    "display_name": {"zh":"Extended File Tools","en":"Extended File Tools"},
    "description": {
        "zh": "Extended file tools using v2 VFS: existence checks, zip, unzip, open, and share. Move, copy, and file info are provided by the built-in file tools.",
        "en": "Extended file tools using v2 VFS: existence checks, zip, unzip, open, and share. Move, copy, and file info are provided by the built-in file tools."
    },
    "category": "File",
    "enabledByDefault": true,
    "tools": [
        {
            "name": "file_exists",
            "display": {"label": {"zh": "Check file", "en": "Check file"}, "icon": "file", "targetParameter": "path"},
            "description": {"zh":"Check if a file or directory exists.","en":"Check if a file or directory exists."},
            "parameters": [
                {"name":"path","description":{"zh":"Target path (VFS path)","en":"Target path (VFS path)"},"type":"string","required":true}
            ]
        },
        {
            "name": "zip_files",
            "display": {"label": {"zh": "Zip files", "en": "Zip files"}, "icon": "package", "targetParameter": "source"},
            "description": {"zh":"Zip files/directories.","en":"Zip files/directories."},
            "parameters": [
                {"name":"source","description":{"zh":"Source path (VFS path)","en":"Source path (VFS path)"},"type":"string","required":true},
                {"name":"destination","description":{"zh":"Destination zip path (VFS path)","en":"Destination zip path (VFS path)"},"type":"string","required":true},
                {"name":"include_root_directory","description":{"zh":"When zipping a directory, keep the source directory name as the top-level folder, default true","en":"When zipping a directory, keep the source directory name as the top-level folder, default true"},"type":"boolean","required":false}
            ]
        },
        {
            "name": "unzip_files",
            "display": {"label": {"zh": "Unzip files", "en": "Unzip files"}, "icon": "package", "targetParameter": "source"},
            "description": {"zh":"Unzip an archive.","en":"Unzip an archive."},
            "parameters": [
                {"name":"source","description":{"zh":"Zip file path (VFS path)","en":"Zip file path (VFS path)"},"type":"string","required":true},
                {"name":"destination","description":{"zh":"Destination directory (VFS path)","en":"Destination directory (VFS path)"},"type":"string","required":true}
            ]
        },
        {
            "name": "open_file",
            "display": {"label": {"zh": "Open file", "en": "Open file"}, "icon": "file", "targetParameter": "path"},
            "description": {"zh":"Open a file with system default app.","en":"Open a file with system default app."},
            "parameters": [
                {"name":"path","description":{"zh":"File path (VFS path)","en":"File path (VFS path)"},"type":"string","required":true}
            ]
        },
        {
            "name": "share_file",
            "display": {"label": {"zh": "Share file", "en": "Share file"}, "icon": "file", "targetParameter": "path"},
            "description": {"zh":"Share a file with other apps.","en":"Share a file with other apps."},
            "parameters": [
                {"name":"path","description":{"zh":"File path (VFS path)","en":"File path (VFS path)"},"type":"string","required":true},
                {"name":"title","description":{"zh":"Optional: share title","en":"Optional: share title"},"type":"string","required":false}
            ]
        }
    ]
}*/

/** Implements extended file tools through the shared v2 VFS host API. */
const ExtendedFileTools = (function () {
    interface ToolResponse<T> {
        success: boolean;
        message: string;
        data: T;
    }

    interface PathParams {
        path: string;
    }

    interface TransferParams {
        source: string;
        destination: string;
    }

    interface ZipParams extends TransferParams {
        include_root_directory?: boolean;
    }

    interface ShareParams extends PathParams {
        title?: string;
    }

    /** Checks whether a VFS path exists without treating absence as a tool failure. */
    async function file_exists(params: PathParams): Promise<ToolResponse<FileExistsData>> {
        const result = await Tools.Files.exists(params.path);
        return { success: true, message: 'Check complete', data: result };
    }

    /** Creates a ZIP archive with the requested root directory layout. */
    async function zip_files(params: ZipParams): Promise<ToolResponse<FileOperationData>> {
        const result = await Tools.Files.zip(params.source, params.destination, params.include_root_directory);
        return { success: result.successful, message: result.details, data: result };
    }

    /** Extracts a ZIP archive to a VFS directory. */
    async function unzip_files(params: TransferParams): Promise<ToolResponse<FileOperationData>> {
        const result = await Tools.Files.unzip(params.source, params.destination);
        return { success: result.successful, message: result.details, data: result };
    }

    /** Opens a VFS file using the host's system handler. */
    async function open_file(params: PathParams): Promise<ToolResponse<FileOperationData>> {
        const result = await Tools.Files.open(params.path);
        return { success: result.successful, message: result.details, data: result };
    }

    /** Shares a VFS file through the host with an optional title. */
    async function share_file(params: ShareParams): Promise<ToolResponse<FileOperationData>> {
        const result = await Tools.Files.share(params.path, params.title);
        return { success: result.successful, message: result.details, data: result };
    }

    /** Completes a tool invocation and reports host errors to the caller. */
    async function completeTool<P, T>(func: (params: P) => Promise<ToolResponse<T>>, params: P): Promise<void> {
        try {
            complete(await func(params));
        } catch (error: unknown) {
            complete({ success: false, message: String(error) });
        }
    }

    /** Reports package availability without performing file operations. */
    async function main(): Promise<void> {
        complete({ success: true, message: 'Extended file tools package loaded' });
    }

    return {
        /** Completes a VFS existence check. */
        file_exists: (params: PathParams) => completeTool(file_exists, params),
        /** Completes a VFS archive operation. */
        zip_files: (params: ZipParams) => completeTool(zip_files, params),
        /** Completes a VFS extraction operation. */
        unzip_files: (params: TransferParams) => completeTool(unzip_files, params),
        /** Completes a host file open operation. */
        open_file: (params: PathParams) => completeTool(open_file, params),
        /** Completes a host file share operation. */
        share_file: (params: ShareParams) => completeTool(share_file, params),
        main,
    };
})();

exports.file_exists = ExtendedFileTools.file_exists;
exports.zip_files = ExtendedFileTools.zip_files;
exports.unzip_files = ExtendedFileTools.unzip_files;
exports.open_file = ExtendedFileTools.open_file;
exports.share_file = ExtendedFileTools.share_file;
exports.main = ExtendedFileTools.main;
