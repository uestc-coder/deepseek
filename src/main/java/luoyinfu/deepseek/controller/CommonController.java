package luoyinfu.deepseek.controller;


import lombok.RequiredArgsConstructor;
import luoyinfu.deepseek.constant.TypeContant;
import luoyinfu.deepseek.repository.ChatHistoryRepository;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.content.Media;
import org.springframework.util.MimeType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import reactor.core.publisher.Flux;

import java.util.List;

@RestController
@RequestMapping("/ai")
@RequiredArgsConstructor
public class CommonController {


    private final ChatClient chatClient;

    private final ChatHistoryRepository chatHistoryRepository;

    @PostMapping("/chat/string")
    public String chat(@RequestParam String prompt,
                       @RequestParam String conversationId,
                        @RequestParam(required = false) List<MultipartFile> files){
        //将conservationId存储到repository中
        chatHistoryRepository.save(TypeContant.CHAT_TYPE,conversationId);

        //判断是否有文件
        if(files==null||files.isEmpty()){
            return chatClient.prompt().user(prompt)
                    .advisors(a->a.param(ChatMemory.CONVERSATION_ID,conversationId)).call().content();
        }else{
            //如果有文件，就将文件加入prompt中
            List<Media> mediaias = files.stream().map(s->new Media(MimeType.valueOf(s.getContentType()),s.getResource())).toList();

            return chatClient.prompt().user(s->s.text(prompt).media(mediaias.toArray(new Media[0])))
                    .advisors(a->a.param(ChatMemory.CONVERSATION_ID,conversationId)).call().content();
        }




       }
    @PostMapping(value = "/chat/flux",produces = "text/html;charset=UTF-8")
    public Flux<String> chatFlux(@RequestParam String prompt,
                                 @RequestParam String conversationId,
                                 @RequestParam(required = false) List<MultipartFile> files){
        //将conservationId存储到repository中
        chatHistoryRepository.save(TypeContant.CHAT_TYPE,conversationId);

        //判断是否有文件
        if(files==null||files.isEmpty()){
            return chatClient.prompt().user(prompt)
                    .advisors(a->a.param(ChatMemory.CONVERSATION_ID,conversationId)).stream().content();
        }else{
            //如果有文件，就将文件加入prompt中
            List<Media> mediaias = files.stream().map(s->new Media(MimeType.valueOf(s.getContentType()),s.getResource())).toList();

            return chatClient.prompt().user(s->s.text(prompt).media(mediaias.toArray(new Media[0])))
                    .advisors(a->a.param(ChatMemory.CONVERSATION_ID,conversationId)).stream().content();
        }
    }


}

