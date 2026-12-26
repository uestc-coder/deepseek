package luoyinfu.deepseek.repository;


import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.ibatis.javassist.Loader;
import org.springframework.ai.document.Document;
import org.springframework.ai.reader.ExtractedTextFormatter;
import org.springframework.ai.reader.pdf.PagePdfDocumentReader;
import org.springframework.ai.reader.pdf.config.PdfDocumentReaderConfig;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.SimpleVectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;


import java.io.*;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Properties;

@Data
@AllArgsConstructor
@Component
@Slf4j
public class LocalFileReposity {

    private final Properties properties=new Properties();

    @Autowired
    private  SimpleVectorStore vectorStore;

    public boolean save(String id , Resource resource) {
        //保存本地
        String filename = resource.getFilename();
        File target= new File(Objects.requireNonNull(filename));
        try (   InputStream inputStream = resource.getInputStream()){

            Files.copy(inputStream,target.toPath());
        } catch (IOException e) {
            log.error("Failed to save PDF file",e);
            return false;
        }

        properties.put(id,filename);

        return true;
    }


    public Resource upload(String id){
        String property = properties.getProperty(id);
        if(property==null){
            return null;
        }
        //获得资源
        Resource resource  = new FileSystemResource(property);
        if(!resource.exists()){
            return null;
        }

        return resource;
    }

    //将pdf转变成documents
    public List<Document> pdfToDocuments(Resource resource) {
        // 1. 创建 PDF 读取器
        PagePdfDocumentReader reader = new PagePdfDocumentReader(
                resource,                                     // 你的 PDF 文件
                PdfDocumentReaderConfig.builder()
                        .withPageExtractedTextFormatter(ExtractedTextFormatter.defaults())
                        .withPagesPerDocument(1)              // 每 1 页 = 1 个 Document
                        .build()
        );
        // 2. 读取（读取的同时已经按页切好了）
        List<Document> read = reader.read();

            TokenTextSplitter splitter = TokenTextSplitter.builder()
                    .withChunkSize(1000)                  // 每块最多 1000 个 token，超过就切
                    .withMinChunkSizeChars(400)           // 切完合并时，块最少 400 个字符，太短的块会并到下一块
                    .withMinChunkLengthToEmbed(10)        // 块长度少于 10 个字符的直接丢掉，不参与向量化
                    .withMaxNumChunks(5000)               // 最多切出 5000 块，多出来的直接丢弃
                    .withKeepSeparator(true)              // 切的时候保留原来的分隔符（换行、标点等）
                    .withPunctuationMarks(List.of('。', '？', '！', '；'))   // 优先按这些中文标点断句
                    .build();                             // 按上面这些参数造出切分器
            return splitter.apply(read);         // 用这个切分器去切文档，返回结果

    }

    public void setPdf(List<Document> documents) {
        vectorStore.add(documents);
    }



    @PostConstruct
    public void init (){
        //加载id信息和文件名

            File file = new File("pdf.properties");
            if(file.exists()){
                try ( InputStreamReader inputStreamReader = new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8)) {
                    properties.load(inputStreamReader);
                } catch (IOException e) {
                    throw new RuntimeException("Failed to load PDF properties",e);
                }
            }

        File vectorsStoreFile = new File("vectorstore.json");
            if(vectorsStoreFile.exists()){
                vectorStore.load(vectorsStoreFile);
            }


    }


    @PreDestroy
    public void persistent(){
        //保存id信息和文件名
        try (FileWriter writer = new FileWriter(new File("pdf.properties"), StandardCharsets.UTF_8)) {
            properties.store(writer, LocalDateTime.now().toString());
        } catch (IOException e) {
            throw new RuntimeException("Failed to save PDF properties",e);
               }
        //保存向量存储
        File vectorsStore = new File("vectorstore.json");
        vectorStore.save(vectorsStore);

    }
}
