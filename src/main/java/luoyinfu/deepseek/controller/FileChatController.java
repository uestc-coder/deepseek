package luoyinfu.deepseek.controller;


import lombok.Data;
import lombok.RequiredArgsConstructor;
import luoyinfu.deepseek.constant.TypeContant;
import luoyinfu.deepseek.repository.ChatHistoryRepository;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/ai/chat/pdf")
@RequiredArgsConstructor
public class FileChatController {


    private final ChatClient vectorStoreChatClient;

    private final ChatHistoryRepository chatHistoryRepository;



       @GetMapping(value = "/chat",produces = "text/html;charset=UTF-8")
    public Flux<String> chatWithPDF(@RequestParam String prompt, @RequestParam String conversationId){
        //将conservationId存储到repository中
        chatHistoryRepository.save(TypeContant.FILE_TYPE,conversationId);

        return vectorStoreChatClient.prompt().user(prompt)
                .advisors(a->a.param(ChatMemory.CONVERSATION_ID,conversationId))
               .stream().content();
    }
}
