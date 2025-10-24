package utils

import (
	"path/filepath"
	"strings"
)

// IsAllowedFileType 验证文件类型是否允许
func IsAllowedFileType(filename string) bool {
	allowedExtensions := map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".gif":  true,
	}

	ext := strings.ToLower(filepath.Ext(filename))
	return allowedExtensions[ext]
}