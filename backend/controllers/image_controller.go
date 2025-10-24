package controllers

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/FishCat233/cat-memes-stores/models"
	"github.com/FishCat233/cat-memes-stores/utils"

	"gorm.io/gorm"
)

// ImageController 图片控制器
type ImageController struct {
	DB *gorm.DB
}

// NewImageController 创建图片控制器实例
func NewImageController(db *gorm.DB) *ImageController {
	return &ImageController{DB: db}
}

// GetImages 获取所有图片
func (ctrl *ImageController) GetImages(w http.ResponseWriter, r *http.Request) {
	images, err := models.GetAllImages(ctrl.DB)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "获取图片列表失败"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   images,
	})
}

// GetImageByID 根据ID获取单个图片
func (ctrl *ImageController) GetImageByID(w http.ResponseWriter, r *http.Request, id uint) {
	image, err := models.GetImageByID(ctrl.DB, id)
	if err == gorm.ErrRecordNotFound {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片不存在"})
		return
	} else if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "获取图片失败"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   image,
	})
}

// UploadImage 上传图片
func (ctrl *ImageController) UploadImage(w http.ResponseWriter, r *http.Request) {
	// 限制上传文件大小为10MB
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片过大，请上传小于10MB的图片"})
		return
	}

	// 获取上传的文件
	file, handler, err := r.FormFile("file")
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "请选择要上传的图片"})
		return
	}
	defer file.Close()

	// 验证文件类型
	if !utils.IsAllowedFileType(handler.Filename) {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "只允许上传jpg、jpeg、png、gif格式的图片"})
		return
	}

	// 生成唯一文件名
	ext := filepath.Ext(handler.Filename)
	filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)
	filePathOnDisk := filepath.Join("uploads", filename)

	// 创建目标文件
	dst, err := os.Create(filePathOnDisk)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "创建文件失败"})
		return
	}
	defer dst.Close()

	// 复制文件内容
	if _, err = io.Copy(dst, file); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "保存文件失败"})
		return
	}

	// 获取其他表单字段
	title := r.FormValue("title")
	description := r.FormValue("description")

	// 创建图片记录
	image := &models.Image{
		Filename:    handler.Filename,
		Filepath:    filepath.Join("/uploads", filename),
		Title:       title,
		Description: description,
	}

	// 保存到数据库
	if err := models.CreateImage(ctrl.DB, image); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "保存到数据库失败"})
		return
	}

	// 返回成功响应
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   image,
	})
}

// DeleteImage 删除图片
func (ctrl *ImageController) DeleteImage(w http.ResponseWriter, r *http.Request, id uint) {
	// 先查询图片信息以获取文件路径
	image, err := models.GetImageByID(ctrl.DB, id)
	if err == gorm.ErrRecordNotFound {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片不存在"})
		return
	} else if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "查询图片失败"})
		return
	}

	// 删除数据库记录
	if err := models.DeleteImage(ctrl.DB, id); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "删除数据库记录失败"})
		return
	}

	// 删除文件
	if image.Filepath != "" {
		// 移除路径前缀
		filePathOnDisk := strings.TrimPrefix(image.Filepath, "/uploads/")
		filePathOnDisk = "uploads" + string(os.PathSeparator) + filePathOnDisk

		if err := os.Remove(filePathOnDisk); err != nil {
			log.Printf("删除文件失败: %v\n", err)
			// 继续，因为数据库记录已经删除
		}
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":  "success",
		"message": "图片删除成功",
	})
}

// HandleImages 处理图片相关请求
func (ctrl *ImageController) HandleImages(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	switch r.Method {
	case "GET":
		ctrl.GetImages(w, r)
	case "POST":
		ctrl.UploadImage(w, r)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
	}
}

// HandleImageByID 处理单个图片请求
func (ctrl *ImageController) HandleImageByID(w http.ResponseWriter, r *http.Request) {
	// 从URL中提取ID
	idStr := strings.TrimPrefix(r.URL.Path, "/api/images/")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid image ID"})
		return
	}

	w.Header().Set("Content-Type", "application/json")

	switch r.Method {
	case "GET":
		ctrl.GetImageByID(w, r, uint(id))
	case "DELETE":
		ctrl.DeleteImage(w, r, uint(id))
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
	}
}