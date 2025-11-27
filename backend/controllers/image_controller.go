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

// GetImages 获取图片列表（支持分页和搜索）
// @Summary 获取图片列表
// @Description 获取图片列表，支持关键字搜索、标签过滤和分页
// @Tags 图片管理
// @Accept json
// @Produce json
// @Param keyword query string false "搜索关键字"
// @Param tag query string false "标签名称"
// @Param page query int false "页码，默认1"
// @Param pageSize query int false "每页数量，默认10，最大50"
// @Success 200 {object} map[string]interface{} "图片列表"
// @Failure 500 {object} map[string]string "获取图片列表失败"
// @Router /images [get]
func (ctrl *ImageController) GetImages(w http.ResponseWriter, r *http.Request) {
	// 获取查询参数
	keyword := r.URL.Query().Get("keyword")
	tagName := r.URL.Query().Get("tag")

	// 获取分页参数，默认为第1页，每页10条
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	pageSize, _ := strconv.Atoi(r.URL.Query().Get("pageSize"))

	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 50 {
		pageSize = 10
	}

	// 计算偏移量
	offset := (page - 1) * pageSize

	var images []models.Image
	var err error
	var total int64

	db := ctrl.DB.Model(&models.Image{}).Preload("Tags")

	// 如果有搜索条件
	if keyword != "" || tagName != "" {
		// 先计算总数
		err = models.SearchImagesCount(db, keyword, tagName, &total)
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": "获取图片总数失败"})
			return
		}

		// 然后获取分页数据
		images, err = models.SearchImagesPaged(db, keyword, tagName, pageSize, offset)
	} else {
		// 计算总数
		db.Count(&total)

		// 获取分页数据
		err = db.Order("created_at DESC").Limit(pageSize).Offset(offset).Find(&images).Error
	}

	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "获取图片列表失败"})
		return
	}

	// 计算总页数
	totalPages := (int(total) + pageSize - 1) / pageSize

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   images,
		"pagination": map[string]interface{}{
			"current_page": page,
			"page_size":    pageSize,
			"total_items":  total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
		},
	})
}

// GetImageByID 通过ID获取图片
// @Summary 通过ID获取图片
// @Description 根据图片ID获取单个图片的详细信息
// @Tags 图片管理
// @Accept json
// @Produce json
// @Param id path uint true "图片ID"
// @Success 200 {object} models.Image "图片信息"
// @Failure 400 {object} map[string]string "无效的图片ID"
// @Failure 404 {object} map[string]string "图片不存在"
// @Failure 500 {object} map[string]string "获取图片失败"
// @Security BearerAuth
// @Router /images/{id} [get]
func (ctrl *ImageController) GetImageByID(w http.ResponseWriter, r *http.Request, id uint) {
	// 从请求中获取用户ID（在JWT认证中间件中已设置）
	userIDInterface := r.Context().Value("userID")
	userID, ok := userIDInterface.(uint)
	if !ok {
		userID = 0 // 默认用户ID
	}

	// 获取客户端IP地址
	ipAddress := r.RemoteAddr
	if xForwardedFor := r.Header.Get("X-Forwarded-For"); xForwardedFor != "" {
		ipAddress = strings.Split(xForwardedFor, ",")[0]
	}

	// 使用新方法获取图片并记录活动
	image, err := models.GetImageWithActivity(ctrl.DB, id, userID, ipAddress)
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
// @Summary 上传图片
// @Description 上传新图片并添加相关标签
// @Tags 图片管理
// @Accept multipart/form-data
// @Produce json
// @Param title formData string true "图片标题"
// @Param description formData string false "图片描述"
// @Param tags formData string false "图片标签（逗号分隔）"
// @Param file formData file true "图片文件"
// @Success 200 {object} models.Image "图片上传成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 500 {object} map[string]string "图片上传失败"
// @Security BearerAuth
// @Router /images [post]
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
	filePathOnDisk := filepath.Join("static", "uploads", filename)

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

	// 获取表单字段
	title := r.FormValue("title")
	description := r.FormValue("description")
	tagsStr := r.FormValue("tags") // 标签，格式为逗号分隔的字符串

	// 创建图片记录
	image := &models.Image{
		Filename:    handler.Filename,
		Filepath:    filepath.Join("/static", "uploads", filename),
		Title:       title,
		Description: description,
	}

	// 从请求头中获取用户ID（在JWT认证中间件中已设置）
	userIDStr := r.Header.Get("X-User-ID")
	if userIDStr == "" {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "未授权"})
		return
	}
	var userID uint
	if _, err = fmt.Sscanf(userIDStr, "%d", &userID); err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "用户ID格式错误"})
		return
	}

	// 获取客户端IP地址
	ipAddress := r.RemoteAddr
	if xForwardedFor := r.Header.Get("X-Forwarded-For"); xForwardedFor != "" {
		ipAddress = strings.Split(xForwardedFor, ",")[0]
	}

	// 开始事务
	err = ctrl.DB.Transaction(func(tx *gorm.DB) error {
		// 保存图片，同时记录活动
		if err := models.CreateImage(tx, image, userID, ipAddress); err != nil {
			return err
		}

		// 处理标签
		if tagsStr != "" {
			// 分割标签字符串
			tagNames := strings.Split(strings.ReplaceAll(tagsStr, " ", ""), ",")
			if len(tagNames) > 0 {
				if err := models.AddTagsToImage(tx, image.ID, tagNames); err != nil {
					return err
				}
			}
		}

		// 重新加载图片，包含标签信息
		return tx.Preload("Tags").First(image, image.ID).Error
	})

	if err != nil {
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
// @Summary 删除图片
// @Description 根据图片ID删除图片及其相关数据
// @Tags 图片管理
// @Accept json
// @Produce json
// @Param id path uint true "图片ID"
// @Success 200 {object} map[string]string "图片删除成功"
// @Failure 400 {object} map[string]string "无效的图片ID"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 404 {object} map[string]string "图片不存在"
// @Failure 500 {object} map[string]string "图片删除失败"
// @Security BearerAuth
// @Router /images/{id} [delete]
func (ctrl *ImageController) DeleteImage(w http.ResponseWriter, r *http.Request, id uint) {
	// 先查询图片信息以获取文件路径
	var image models.Image
	err := ctrl.DB.First(&image, id).Error
	if err == gorm.ErrRecordNotFound {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片不存在"})
		return
	} else if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "查询图片失败"})
		return
	}

	// 从请求头中获取用户ID（在JWT认证中间件中已设置）
	// 从请求头中获取用户ID（在JWT认证中间件中已设置）
	userIDStr := r.Header.Get("X-User-ID")
	if userIDStr == "" {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "未授权"})
		return
	}
	var userID uint
	if _, err = fmt.Sscanf(userIDStr, "%d", &userID); err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "用户ID格式错误"})
		return
	}

	// 获取客户端IP地址
	ipAddress := r.RemoteAddr
	if xForwardedFor := r.Header.Get("X-Forwarded-For"); xForwardedFor != "" {
		ipAddress = strings.Split(xForwardedFor, ",")[0]
	}

	// 删除数据库记录（会自动处理标签关联并记录活动）
	if err := models.DeleteImage(ctrl.DB, id, userID, ipAddress); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "删除数据库记录失败"})
		return
	}

	// 删除文件
	if image.Filepath != "" {
		// 移除路径前缀并转换为文件系统路径
		filePathOnDisk := strings.TrimPrefix(image.Filepath, "/static/")
		filePathOnDisk = filepath.Join("static", filePathOnDisk)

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

// HandleImages 处理图片相关路由
// @Summary 处理图片相关路由
// @Description 根据请求方法分发到对应的图片处理函数
// @Tags 图片管理
// @Accept json
// @Produce json
// @Security BearerAuth
// @Router /images [post]
func (ctrl *ImageController) HandleImages(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	switch r.Method {
	case "GET":
		ctrl.GetImages(w, r)
	case "POST":
		ctrl.UploadImage(w, r)
	case "PUT":
		ctrl.UpdateImage(w, r)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
	}
}

// UpdateImage 更新图片信息和标签
// @Summary 更新图片信息和标签
// @Description 更新图片的标题、描述和标签信息
// @Tags 图片管理
// @Accept json
// @Produce json
// @Param request body map[string]interface{} true "更新图片请求"
// @Success 200 {object} models.Image "图片更新成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 404 {object} map[string]string "图片不存在"
// @Failure 500 {object} map[string]string "更新图片失败"
// @Security BearerAuth
// @Router /images [put]
func (ctrl *ImageController) UpdateImage(w http.ResponseWriter, r *http.Request) {
	// 解析请求体
	var req struct {
		ID          uint     `json:"id"`
		Title       string   `json:"title"`
		Description string   `json:"description"`
		Tags        []string `json:"tags"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "无效的请求格式"})
		return
	}

	// 验证ID
	if req.ID == 0 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片ID不能为空"})
		return
	}

	// 获取图片
	var image models.Image
	if err := ctrl.DB.First(&image, req.ID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			w.WriteHeader(http.StatusNotFound)
			json.NewEncoder(w).Encode(map[string]string{"error": "图片不存在"})
		} else {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": "查询图片失败"})
		}
		return
	}

	// 更新图片信息
	image.Title = req.Title
	image.Description = req.Description

	// 从请求中获取用户ID（在JWT认证中间件中已设置）
	userIDStr := r.Header.Get("X-User-ID")
	if userIDStr == "" {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "未授权"})
		return
	}
	var userID uint
	if _, err := fmt.Sscanf(userIDStr, "%d", &userID); err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "用户ID格式错误"})
		return
	}

	// 获取客户端IP地址
	ipAddress := r.RemoteAddr
	if xForwardedFor := r.Header.Get("X-Forwarded-For"); xForwardedFor != "" {
		ipAddress = strings.Split(xForwardedFor, ",")[0]
	}

	// 更新图片和标签，同时记录活动
	if err := models.UpdateImageWithTags(ctrl.DB, &image, req.Tags, userID, ipAddress); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "更新图片失败"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   image,
	})
}

// HandleImageByID 处理单个图片请求和图片活动记录请求
// @Summary 处理单个图片请求和图片活动记录请求
// @Description 根据请求路径和方法分发到对应的单个图片处理函数
// @Tags 图片管理
// @Accept json
// @Produce json
// @Security BearerAuth
// @Router /images/{id} [get]
func (ctrl *ImageController) HandleImageByID(w http.ResponseWriter, r *http.Request) {
	// 判断是否为图片内容请求
	if strings.HasSuffix(r.URL.Path, "/content") && r.Method == "GET" {
		// 从URL中提取ID
		idStr := strings.TrimPrefix(strings.TrimSuffix(r.URL.Path, "/content"), "/api/images/")
		id, err := strconv.ParseUint(idStr, 10, 32)
		if err != nil {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "Invalid image ID"})
			return
		}
		ctrl.ServeImageContent(w, r, uint(id))
		return
	}

	// 判断是否为活动记录请求
	if strings.HasSuffix(r.URL.Path, "/activities") && r.Method == "GET" {
		ctrl.GetImageActivities(w, r)
		return
	}

	// 设置JSON响应类型
	w.Header().Set("Content-Type", "application/json")

	// 从URL中提取ID
	idStr := strings.TrimPrefix(r.URL.Path, "/api/images/")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid image ID"})
		return
	}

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

// ServeImageContent 通过ID提供图片内容
// @Summary 通过ID提供图片内容
// @Description 根据图片ID提供图片文件内容
// @Tags 图片管理
// @Accept json
// @Produce image/jpeg,image/png,image/gif
// @Param id path uint true "图片ID"
// @Success 200 {file} file "图片文件内容"
// @Failure 400 {object} map[string]string "无效的图片ID"
// @Failure 404 {object} map[string]string "图片不存在"
// @Failure 500 {object} map[string]string "提供图片内容失败"
// @Security BearerAuth
// @Router /images/{id}/content [get]
func (ctrl *ImageController) ServeImageContent(w http.ResponseWriter, r *http.Request, id uint) {
	// 查询图片信息以获取文件路径
	var image models.Image
	err := ctrl.DB.First(&image, id).Error
	if err == gorm.ErrRecordNotFound {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片不存在"})
		return
	} else if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "查询图片失败"})
		return
	}

	// 构建文件系统路径
	filePathOnDisk := strings.TrimPrefix(image.Filepath, "/static/")
	filePathOnDisk = filepath.Join("static", filePathOnDisk)

	// 检查文件是否存在
	if _, err := os.Stat(filePathOnDisk); os.IsNotExist(err) {
		w.WriteHeader(http.StatusNotFound)
		json.NewEncoder(w).Encode(map[string]string{"error": "图片文件不存在"})
		return
	}

	// 根据文件扩展名设置正确的Content-Type
	ext := filepath.Ext(filePathOnDisk)
	switch strings.ToLower(ext) {
	case ".jpg", ".jpeg":
		w.Header().Set("Content-Type", "image/jpeg")
	case ".png":
		w.Header().Set("Content-Type", "image/png")
	case ".gif":
		w.Header().Set("Content-Type", "image/gif")
	default:
		w.Header().Set("Content-Type", "application/octet-stream")
	}

	// 提供文件内容
	http.ServeFile(w, r, filePathOnDisk)
}

// GetTags 获取所有标签
// @Summary 获取所有标签
// @Description 获取系统中所有的图片标签
// @Tags 图片管理
// @Accept json
// @Produce json
// @Success 200 {array} models.Tag "标签列表"
// @Failure 500 {object} map[string]string "获取标签列表失败"
// @Router /tags [get]
func (ctrl *ImageController) GetTags(w http.ResponseWriter, r *http.Request) {
	if r.Method != "GET" {
		w.WriteHeader(http.StatusMethodNotAllowed)
		json.NewEncoder(w).Encode(map[string]string{"error": "Method not allowed"})
		return
	}

	tags, err := models.GetTags(ctrl.DB)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "获取标签失败"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   tags,
	})
}

// GetImageActivities 获取图片的操作记录
// @Summary 获取图片的操作记录
// @Description 获取指定图片的所有操作活动记录
// @Tags 图片管理
// @Accept json
// @Produce json
// @Param id path uint true "图片ID"
// @Param limit query int false "每页数量，默认10"
// @Param offset query int false "偏移量，默认0"
// @Success 200 {array} models.Activity "图片活动记录列表"
// @Failure 400 {object} map[string]string "无效的图片ID"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 500 {object} map[string]string "获取活动记录失败"
// @Security BearerAuth
// @Router /images/{id}/activities [get]
func (ctrl *ImageController) GetImageActivities(w http.ResponseWriter, r *http.Request) {
	// 从URL中提取图片ID
	idStr := strings.TrimPrefix(r.URL.Path, "/api/images/")
	idStr = strings.TrimSuffix(idStr, "/activities")
	id, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{"error": "Invalid image ID"})
		return
	}

	// 获取分页参数
	limitStr := r.URL.Query().Get("limit")
	offsetStr := r.URL.Query().Get("offset")

	limit := 10 // 默认值
	offset := 0 // 默认值

	if limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
		}
	}

	if offsetStr != "" {
		if o, err := strconv.Atoi(offsetStr); err == nil && o >= 0 {
			offset = o
		}
	}

	// 获取活动记录
	activities, err := models.GetImageActivities(ctrl.DB, uint(id), limit, offset)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]string{"error": "获取活动记录失败"})
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status": "success",
		"data":   activities,
	})
}
