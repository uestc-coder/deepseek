package luoyinfu.deepseek.controller;


import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import luoyinfu.deepseek.entity.Result;
import luoyinfu.deepseek.repository.LocalFileReposity;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@RestController
@Slf4j

@RequestMapping("/ai/history/pdf")
public class FileLoadController {

    @Autowired
    private LocalFileReposity localFileReposity;


    @PostMapping("/save")
    public Result save(@RequestParam String id ,
                       @RequestParam MultipartFile file){

       if(!file.getContentType().equals("application/pdf")){
           return Result.error("文件格式错误");
       }
       //保存文件
        boolean save = localFileReposity.save(id, file.getResource());
       if(!save){
           return Result.error("文件保存失败");
       }

       //写入向量数据库中
       localFileReposity.setPdf(localFileReposity.pdfToDocuments(file.getResource()));


        return Result.success();
    }


    @GetMapping("/upload")
    public ResponseEntity<Resource> upload(@RequestParam String id){
        Resource upload = localFileReposity.upload(id);
        if(upload==null){
            throw new IllegalArgumentException("文件不存在");
        }
        String filename = upload.getFilename();
        filename = URLDecoder.decode(filename, StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)   // ← 明确告诉浏览器“这是二进制文件”
                .header("Content-Disposition", "attachment; filename=\"" + filename + "\"")
                .body(upload);


    }


}
